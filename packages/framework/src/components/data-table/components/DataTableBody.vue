<script setup lang="ts" generic="TRow extends RowData">
import type { RowData } from '@tanstack/vue-table'
import type { DataTableBodyRowEntry } from '../composables/useRowVirtualizer'
import type { DataTableBodySlots, DataTableInstance, DataTableRowInstance, DataTableVirtualScrollConfig } from '../types'
import { VueDraggable } from '@panova/ui/components/ui-ext/draggable'
import { TableBody, TableCell, TableRow } from '@panova/ui/components/ui/table'
import { cn } from '@panova/ui/lib/cn'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed, shallowRef, useSlots, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRowVirtualizer } from '../composables/useRowVirtualizer'
import { injectTableContext } from '../composables/useTableContext'
import { DENSITY_PRESETS } from '../utils/density'
import { getSlotNamesByPrefix } from '../utils/slot'
import DataTableContextMenu from './DataTableContextMenu.vue'
import DataTableRow from './DataTableRow.vue'

// 数据表格主体
defineOptions({ name: 'DataTableBody' })

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  emptyText: '',
  scrollElement: null,
  enableRowDrag: false,
})

const emit = defineEmits<{
  /** 点击数据行时回传行模型与原始鼠标事件 */
  (e: 'rowClick', row: DataTableRowInstance<TRow>, event: MouseEvent): void
  /** 双击数据行时回传行模型与原始鼠标事件 */
  (e: 'rowDblclick', row: DataTableRowInstance<TRow>, event: MouseEvent): void
  /** 提交拖拽后的原始行数据顺序 */
  (e: 'update:rowOrder', rows: TRow[]): void
}>()

/** 由表格列和展开行提供的具名插槽 */
defineSlots<DataTableBodySlots<TRow>>()

interface Props {
  /** TanStack Table 实例 */
  table: DataTableInstance<TRow>
  /** 加载期间保留已有行，但不渲染空态 */
  loading?: boolean
  /** 空态文案 */
  emptyText?: string
  /** 虚拟滚动监听的滚动容器 */
  scrollElement?: Nullable<HTMLElement>
  /** 虚拟滚动配置，由 DataTableTable 根据行密度统一计算 */
  virtualConfig: DataTableVirtualScrollConfig
  /** 是否启用行拖拽排序 */
  enableRowDrag?: boolean
}

/** 渲染时读取当前插槽，支持条件详情插槽变化 */
const slots = useSlots()

const { t } = useI18n()

/** 外层 DataTableTable 提供的表格级状态 */
const { bordered, size, getActiveDetailColumn } = injectTableContext()

/** 实时读取详情插槽，避免条件插槽变化后仍转发旧集合 */
function hasAnyDetailSlot() {
  return getSlotNamesByPrefix(slots, 'expanded-').length > 0
}

/**
 * 选择详情插槽，依次使用当前列、通用和首个详情插槽
 *
 * @param row 当前展开的行
 * @returns 用于渲染详情的插槽名称
 */
function detailSlotName(row: DataTableRowInstance<TRow>): `expanded-${string}` {
  const activeColumn = getActiveDetailColumn(row.id)

  if (activeColumn && slots[`expanded-${activeColumn}`]) {
    return `expanded-${activeColumn}`
  }
  if (slots['expanded-row']) {
    return 'expanded-row'
  }
  return getSlotNamesByPrefix(slots, 'expanded-')[0] ?? 'expanded-row'
}

/** 计算空态和展开行需要跨越的可见列数 */
function getColspan() {
  return Math.max(1, props.table.getVisibleLeafColumns().length)
}

/** 随主体滚动且可拖拽的行 */
const centerRows = computed(() => props.table.getCenterRows())

/** 自定义空态文案优先于默认译文 */
const emptyTextLabel = computed(() => props.emptyText.length > 0
  ? props.emptyText
  : t('common.empty'))

/** 行 ID 对应当前行模型索引，供键盘定位使用 */
const modelIndexByRowId = computed(() => {
  const result = new Map<string, number>()

  props.table.getRowModel().rows.forEach((row, index) => {
    result.set(row.id, index)
  })
  return result
})

/**
 * 根据表格行 ID 读取当前行在渲染模型中的索引
 * @param row 当前要定位的行
 */
function getModelRowIndex(row: DataTableRowInstance<TRow>) {
  return modelIndexByRowId.value.get(row.id) ?? -1
}

/** 拖拽过程中的临时行顺序 */
const dragRows = shallowRef<DataTableRowInstance<TRow>[]>([])

/** 拖拽状态及开始、结束操作 */
const {
  state: isDraggingRow,
  setTrue: startDraggingRow,
  setFalse: stopDraggingRow,
} = useBoolean()

// 拖拽过程中保留临时顺序，松手后再跟表格行模型对齐
watch(centerRows, (rows) => {
  if (isDraggingRow.value)
    return
  dragRows.value = rows.slice()
}, { immediate: true })

/** 拖拽时关闭虚拟滚动，确保排序目标都在 DOM 中 */
const virtualConfigRef = computed<DataTableVirtualScrollConfig>(() =>
  props.enableRowDrag
    ? { ...props.virtualConfig, enabled: false }
    : props.virtualConfig,
)

/** 拖拽期间使用可调整的行数组，表格实例的行模型保持不变 */
const rowVirtualizer = useRowVirtualizer<TRow>({
  topRows: () => props.table.getTopRows(),
  rows: () => props.enableRowDrag ? dragRows.value : centerRows.value,
  bottomRows: () => props.table.getBottomRows(),
  scrollElement: () => props.scrollElement,
  config: virtualConfigRef,
  hasDetailSlot: hasAnyDetailSlot,
})

/** 首次加载结束后才显示空态 */
const isEmpty = computed(() => !props.loading && rowVirtualizer.bodyItems.value.length === 0)

/**
 * 只把参与虚拟滚动的普通行交给 virtualizer 测量；置顶、置底行没有虚拟下标
 *
 * @param item 当前展示项
 * @returns 模板 ref 回调
 */
function getMeasureRef(item: DataTableBodyRowEntry<TRow>) {
  return item.virtualIndex === undefined
    ? undefined
    : rowVirtualizer.measureRow
}

/** 首次加载时的骨架行数 */
const SKELETON_ROW_COUNT = 8

/** 骨架条按行列使用不同宽度，模拟单元格内容的长度 */
const SKELETON_BAR_WIDTHS = ['w-3/4', 'w-1/2', 'w-2/3', 'w-2/5']

/**
 * 取骨架条宽度
 * @param rowIndex 骨架行序号
 * @param columnIndex 列序号
 * @returns 宽度工具类
 */
function getSkeletonBarWidth(rowIndex: number, columnIndex: number) {
  return SKELETON_BAR_WIDTHS[(rowIndex + columnIndex) % SKELETON_BAR_WIDTHS.length]
}

/** 结束行拖拽并向父组件提交新的行顺序 */
function handleDragEnd() {
  emit('update:rowOrder', dragRows.value.map(r => r.original))
  stopDraggingRow()
}

/**
 * 同步拖拽过程中的临时行集合，保持界面即时反馈
 * @param rows 拖拽组件更新后的临时行集合
 */
function handleDragRowsUpdate(rows: DataTableRowInstance<TRow>[]) {
  dragRows.value = rows
}
</script>

<template>
  <!-- 表格主体：按首次加载骨架、有数据、空态三种情况渲染每一行；整张表共用一个右键菜单 -->
  <DataTableContextMenu :table="props.table">
    <component
      :is="props.enableRowDrag ? VueDraggable : TableBody"
      :class="isEmpty && 'h-full'"
      v-bind="props.enableRowDrag
        ? {
          'modelValue': dragRows,
          'onUpdate:modelValue': handleDragRowsUpdate,
          'animation': 150,
          'handle': '[data-row-drag]',
          // 置顶、置底和详情行也在同一个 `tbody`，只让普通数据行参与排序
          'draggable': 'tr[data-draggable-row]',
          'tag': 'tbody',
          'onChoose': startDraggingRow,
          'onUnchoose': stopDraggingRow,
          'onEnd': handleDragEnd,
        }
        : {}"
    >
      <!-- 有数据：置顶行、普通行、置底行依次排开，展开的行后面接详情行；虚拟滚动时普通行前后有占位行 -->
      <template v-if="rowVirtualizer.bodyItems.value.length">
        <template v-for="item in rowVirtualizer.bodyItems.value" :key="item.key">
          <tr
            v-if="item.kind === 'spacer'"
            aria-hidden="true"
            class="h-(--virtual-padding)"
            :style="{ '--virtual-padding': `${item.height}px` }"
          >
            <td :colspan="getColspan()" class="border-0 p-0" />
          </tr>

          <DataTableRow
            v-else-if="item.kind === 'data'"
            :ref="getMeasureRef(item)"
            :row="item.row"
            :display-row-index="item.displayRowIndex"
            :model-row-index="getModelRowIndex(item.row)"
            :virtual-index="item.virtualIndex"
            :draggable-row="props.enableRowDrag && item.virtualIndex !== undefined"
            @row-click="(targetRow, event) => emit('rowClick', targetRow, event)"
            @row-dblclick="(targetRow, event) => emit('rowDblclick', targetRow, event)"
          >
            <template v-for="name in getSlotNamesByPrefix(slots, 'cell-')" :key="name" #[name]="slotProps">
              <slot :name="name" v-bind="slotProps" />
            </template>
          </DataTableRow>

          <TableRow
            v-else
            :ref="getMeasureRef(item)"
            :data-index="item.virtualIndex"
            :class="cn('hover:bg-transparent data-[state=selected]:bg-transparent', !bordered && 'border-b-0')"
          >
            <!-- 嵌套表格中的勾选框不应清除展开区的右侧内边距；自带 expanded-table-panel 时由它统一控制背景与留白 -->
            <TableCell
              :colspan="getColspan()"
              class="expanded-row-cell"
            >
              <slot :name="detailSlotName(item.row)" :row="item.row.original" :row-index="item.row.index" />
            </TableCell>
          </TableRow>
        </template>
      </template>
      <!-- 首次加载还没有数据：按当前列画骨架行 -->
      <template v-else-if="props.loading">
        <TableRow
          v-for="rowIndex in SKELETON_ROW_COUNT"
          :key="`skeleton-${rowIndex}`"
          :class="cn(DENSITY_PRESETS[size].skeletonRow, !bordered && 'border-b-0')"
        >
          <TableCell
            v-for="(column, columnIndex) in props.table.getVisibleLeafColumns()"
            :key="column.id"
            class="px-tight"
          >
            <div :class="cn('h-3.5 skeleton-bar', getSkeletonBarWidth(rowIndex, columnIndex))" />
          </TableCell>
        </TableRow>
      </template>
      <!-- 空态：一整行居中显示提示文案 -->
      <TableRow v-else :class="cn(isEmpty && 'h-full', !bordered && 'border-b-0')">
        <TableCell
          :colspan="getColspan()"
          class="p-0 text-center text-muted-foreground"
        >
          <div :class="cn('row-center size-full', DENSITY_PRESETS[size].stateCell)">
            <slot name="empty">
              {{ emptyTextLabel }}
            </slot>
          </div>
        </TableCell>
      </TableRow>
    </component>
    <template v-if="$slots['context-menu']" #context-menu="slotProps">
      <slot name="context-menu" v-bind="slotProps" />
    </template>
  </DataTableContextMenu>
</template>
