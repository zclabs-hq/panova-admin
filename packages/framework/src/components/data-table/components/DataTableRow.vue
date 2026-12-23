<script setup lang="ts" generic="TRow extends RowData">
import type { RowData } from '@tanstack/vue-table'
import type { DataTableAlign, DataTableCellInstance, DataTableRowInstance, DataTableRowSlots } from '../types'
import { ChevronDown, ChevronRight } from '@lucide/vue'
import { Button } from '@panova/ui/components/ui/button'
import { TableCell, TableRow } from '@panova/ui/components/ui/table'
import { cn } from '@panova/ui/lib/cn'
import { FlexRender } from '@tanstack/vue-table'
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { injectTableContext } from '../composables/useTableContext'
import { getColumnAlign, getTextAlignClass } from '../utils/alignment'
import { isActionsColumn } from '../utils/column'
import { DENSITY_PRESETS } from '../utils/density'
import { getColumnLayoutStyle, getPinnedColumnClass, getSystemColumnSizeClass, isBeforeEndPinnedColumn } from '../utils/pinning'
import DataTableEllipsisCell from './DataTableEllipsisCell.vue'

// 数据表格行
defineOptions({ name: 'DataTableRow' })

const props = withDefaults(defineProps<Props>(), {
  displayRowIndex: -1,
  modelRowIndex: -1,
  virtualIndex: undefined,
  draggableRow: false,
})

const emit = defineEmits<{
  /** 点击行时回传行模型和原始鼠标事件 */
  (e: 'rowClick', row: DataTableRowInstance<TRow>, event: MouseEvent): void
  /** 双击行时回传行模型和原始鼠标事件 */
  (e: 'rowDblclick', row: DataTableRowInstance<TRow>, event: MouseEvent): void
}>()

/** 将单元格内容交给调用方按行渲染 */
defineSlots<DataTableRowSlots<TRow>>()

interface Props {
  /** TanStack 行实例 */
  row: DataTableRowInstance<TRow>
  /**
   * 行在可视区域中的显示序号，供斑马纹取奇偶
   *
   * row.index 是数据在原始数组中的下标，排序/过滤后不再连续，不能用来算奇偶
   */
  displayRowIndex?: number
  /** 行在 getRowModel().rows 中的下标，键盘导航的焦点坐标基于该模型 */
  modelRowIndex?: number
  /** 虚拟滚动展示项下标，写入 data-index 供 measureElement 定位 */
  virtualIndex?: number
  /** 是否参与行拖拽排序，写入 data-draggable-row 供 SortableJS 选择器识别 */
  draggableRow?: boolean
}

const { t } = useI18n()

/** 外层 DataTableTable 提供的表格级状态 */
const {
  bordered,
  striped,
  size,
  focusedRowIndex,
  focusedColumnId,
  hasDetailSlot,
  getActiveDetailColumn,
  toggleExpandedRow,
} = injectTableContext()

/**
 * 仅为允许展开且有对应详情插槽的非树形父行显示展开按钮
 *
 * @param cell 当前单元格
 * @returns 需要显示详情展开按钮时返回 true
 */
function cellHasDetailToggle(cell: DataTableCellInstance<TRow>) {
  return props.row.getCanExpand()
    && props.row.subRows.length === 0
    && hasDetailSlot(cell.column.id)
}

/**
 * 判断该列详情是否已展开
 *
 * 同时检查行的展开状态和当前列 id，避免表格收起后残留的列记录影响箭头显示
 *
 * @param cell 当前单元格
 * @returns 当前列详情已展开时返回 true
 */
function isCellDetailExpanded(cell: DataTableCellInstance<TRow>) {
  return props.row.getIsExpanded() && getActiveDetailColumn(props.row.id) === cell.column.id
}

/** 排序过滤后的可视行序，优先用于斑马纹 */
const stripeRowIndex = computed(() =>
  props.displayRowIndex >= 0
    ? props.displayRowIndex
    : props.row.index,
)

/** 当前行是否使用斑马纹背景 */
const isStripedRow = computed(() => striped.value && stripeRowIndex.value % 2 === 1)

const rowElementRef = useTemplateRef<InstanceType<typeof TableRow>>('rowElement')

// TableRow 是组件，虚拟滚动的 measureElement 需要拿到它渲染出的 tr
defineExpose({
  rowElement: computed(() =>
    rowElementRef.value?.$el instanceof HTMLElement
      ? rowElementRef.value.$el
      : null,
  ),
})

/**
 * 生成业务单元格对应的插槽名称
 * @param cell 要生成插槽名的业务单元格
 */
function getCellSlotName(cell: DataTableCellInstance<TRow>): `cell-${string}` {
  return `cell-${cell.column.id}`
}

/** 详情列的箭头和内容按列对齐方式排列 */
const detailCellWrapClasses: Record<DataTableAlign, string> = {
  left: 'row gap-tight',
  center: 'row-center gap-tight',
  right: 'row justify-end gap-tight',
}

/**
 * 根据列对齐方式获取详情容器的 class
 * @param cell 要对齐详情内容的单元格
 */
function getDetailCellWrapClass(cell: DataTableCellInstance<TRow>) {
  return detailCellWrapClasses[getColumnAlign(cell.column, 'cell')]
}

/**
 * 判断单元格是否是当前键盘导航焦点
 * @param cell 待判断焦点状态的单元格
 */
function isFocusedCell(cell: DataTableCellInstance<TRow>) {
  return focusedRowIndex.value >= 0
    && props.modelRowIndex === focusedRowIndex.value
    && cell.column.id === focusedColumnId.value
}

/** 行内交互控件与系统操作列不触发整行双击，避免快速连点按钮或勾选框误触 */
const ROW_DBLCLICK_IGNORE_SELECTOR = [
  'button',
  'a',
  'input',
  'textarea',
  'select',
  'label',
  '[role="checkbox"]',
  '[role="radio"]',
  '[role="switch"]',
  '[role="menuitem"]',
  '[role="button"]',
  '[contenteditable="true"]',
  '[data-row-dblclick-ignore]',
  '[data-column-kind="actions"]',
  '[data-column-kind="selection"]',
  '[data-column-kind="drag"]',
].join(', ')

/**
 * 双击非交互区域时抛出整行双击事件，忽略行内按钮、勾选框和系统操作列
 * @param event 原始鼠标双击事件
 */
function handleRowDblclick(event: MouseEvent) {
  if (event.target instanceof Element && event.target.closest(ROW_DBLCLICK_IGNORE_SELECTOR))
    return
  emit('rowDblclick', props.row, event)
}
</script>

<template>
  <!-- 表格一行：渲染每个单元格，支持超长截断和列级详情；右键菜单由表体统一处理 -->
  <TableRow
    ref="rowElement"
    :data-row-id="props.row.id"
    :data-index="props.virtualIndex"
    :data-draggable-row="props.draggableRow ? '' : undefined"
    :data-state="props.row.getIsSelected() ? 'selected' : undefined"
    :class="cn(
      'group hover:bg-transparent data-[state=selected]:bg-transparent',
      !bordered && 'border-b-0',
    )"
    @click="(event: MouseEvent) => emit('rowClick', props.row, event)"
    @dblclick="handleRowDblclick"
  >
    <TableCell
      v-for="(cell, cellIndex) in props.row.getVisibleCells()"
      :key="cell.id"
      :data-column-id="cell.column.id"
      :data-column-kind="cell.column.columnDef.meta?.kind"
      :style="getColumnLayoutStyle(cell.column)"
      :class="cn(
        'right-(--data-table-column-right) left-(--data-table-column-left) w-(--data-table-column-width) min-w-(--data-table-column-width) align-middle leading-normal *:[[role=checkbox]]:mx-auto *:[[role=checkbox]]:translate-y-0!',
        DENSITY_PRESETS[size].cell,
        getSystemColumnSizeClass(cell.column),
        isActionsColumn(cell.column) && 'overflow-visible',
        isBeforeEndPinnedColumn(props.row.getVisibleCells(), cellIndex) && 'border-r-0!',
        getTextAlignClass(cell.column, 'cell'),
        getPinnedColumnClass(cell.column, 'cell', { striped, rowIndex: stripeRowIndex }),
        !cell.column.getIsPinned() && isStripedRow && 'bg-muted/30',
        !cell.column.getIsPinned() && 'group-hover:bg-muted/50 group-data-[state=selected]:bg-selection group-data-[state=selected]:group-hover:bg-selection',
        isFocusedCell(cell) && 'ring-2 ring-ring ring-inset',
        cell.column.columnDef.meta?.cellClass,
      )"
    >
      <!-- 有列级详情时，在单元格内容前显示展开按钮 -->
      <div v-if="cellHasDetailToggle(cell)" :class="getDetailCellWrapClass(cell)">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          class="tree-expand-trigger"
          :aria-label="isCellDetailExpanded(cell) ? t('dataTable.collapse') : t('dataTable.expand')"
          :aria-expanded="isCellDetailExpanded(cell)"
          @click.stop="toggleExpandedRow(props.row, cell.column.id)"
        >
          <ChevronDown v-if="isCellDetailExpanded(cell)" class="size-3.5" aria-hidden="true" />
          <ChevronRight v-else class="size-3.5" aria-hidden="true" />
        </Button>
        <!-- 截断列包一层省略单元格，其余占剩余宽度 -->
        <DataTableEllipsisCell v-if="cell.column.columnDef.meta?.ellipsis" class="min-w-0">
          <slot
            :name="getCellSlotName(cell)"
            :row="props.row.original"
            :row-index="props.row.index"
            :value="cell.getValue()"
            :cell="cell"
          >
            <FlexRender :render="cell.column.columnDef.cell" :props="cell.getContext()" />
          </slot>
        </DataTableEllipsisCell>
        <div v-else class="min-w-0">
          <slot
            :name="getCellSlotName(cell)"
            :row="props.row.original"
            :row-index="props.row.index"
            :value="cell.getValue()"
            :cell="cell"
          >
            <FlexRender :render="cell.column.columnDef.cell" :props="cell.getContext()" />
          </slot>
        </div>
      </div>
      <!-- 无详情按钮的截断列包一层省略单元格 -->
      <DataTableEllipsisCell v-else-if="cell.column.columnDef.meta?.ellipsis">
        <slot
          :name="getCellSlotName(cell)"
          :row="props.row.original"
          :row-index="props.row.index"
          :value="cell.getValue()"
          :cell="cell"
        >
          <FlexRender :render="cell.column.columnDef.cell" :props="cell.getContext()" />
        </slot>
      </DataTableEllipsisCell>
      <!-- 普通单元格直接渲染，不增加包裹节点 -->
      <template v-else>
        <slot
          :name="getCellSlotName(cell)"
          :row="props.row.original"
          :row-index="props.row.index"
          :value="cell.getValue()"
          :cell="cell"
        >
          <FlexRender :render="cell.column.columnDef.cell" :props="cell.getContext()" />
        </slot>
      </template>
    </TableCell>
  </TableRow>
</template>
