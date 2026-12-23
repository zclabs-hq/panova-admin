<script setup lang="ts" generic="TRow extends RowData">
import type { RowData } from '@tanstack/vue-table'
import type { DataTableCellInstance, DataTableInstance, DataTableRowInstance } from '../types'
import { Copy, ListFilterPlus, RotateCw } from '@lucide/vue'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@panova/ui/components/ui/context-menu'
import { useClipboard } from '@panova/ui/composables/useClipboard'
import { toast } from '@panova/ui/lib/toast'
import { computed, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { injectTableContext } from '../composables/useTableContext'
import { getColumnLabel, isSystemColumn } from '../utils/column'

// 整张表共用的右键菜单：挂在表体上，右键时按事件目标找到对应的行和单元格
defineOptions({ name: 'DataTableContextMenu' })

const props = defineProps<Props>()

/** 表体与附加菜单项 */
defineSlots<{
  /** 表体 `tbody`，作为右键菜单的触发区域 */
  'default'?: () => unknown
  /** 当前右键行的附加菜单项 */
  'context-menu'?: (props: { row: TRow }) => unknown
}>()

interface Props {
  /** TanStack Table 实例，用来按行 ID 取回行数据 */
  table: DataTableInstance<TRow>
}

const { t } = useI18n()

/** 外层 DataTableTable 提供的表格级状态 */
const { enableRowContextMenu, showRefresh, refresh } = injectTableContext()

/** 本次右键所在的行 */
const targetRow = shallowRef<Nullable<DataTableRowInstance<TRow>>>(null)

/** 本次右键所在的业务单元格；系统列不参与复制，记为 null */
const targetCell = shallowRef<Nullable<DataTableCellInstance<TRow>>>(null)

/** 复制时优先读取单元格的渲染文本 */
const targetCellElement = shallowRef<Nullable<HTMLElement>>(null)

/** 复制单元格文本到剪贴板 */
const { copy } = useClipboard()

/**
 * 右键先在捕获阶段定位行和单元格，再交给菜单触发器打开
 *
 * @param event 右键事件，currentTarget 是本表的 tbody
 */
function handleContextMenuCapture(event: MouseEvent) {
  // 1. 清空上一次右键命中的行与单元格
  targetRow.value = null
  targetCell.value = null
  targetCellElement.value = null

  if (!enableRowContextMenu.value || !(event.target instanceof Element)) {
    return
  }

  // 2. 校验命中行是否属于当前表格的数据行；详情行、空态或嵌套子表不打开当前表菜单
  const rowElement = event.target.closest('tr')

  if (rowElement?.dataset.rowId == null) {
    event.stopPropagation()
    return
  }

  if (rowElement.parentElement !== event.currentTarget) {
    return
  }

  targetRow.value = props.table.getRowModel().rowsById[rowElement.dataset.rowId] ?? null

  // 3. 记录命中的业务单元格供复制和填入筛选使用，系统列不记录
  const cellElement = event.target.closest('td')

  const columnId = cellElement?.dataset.columnId

  const cell = targetRow.value?.getVisibleCells().find(item => item.column.id === columnId)

  if (cell == null || isSystemColumn(cell.column)) {
    return
  }

  targetCell.value = cell
  targetCellElement.value = cellElement ?? null
}

/**
 * 把单元格原始值转换成剪贴板文本
 * @param value 单元格原始值
 */
function stringifyCellValue(value: unknown): string {
  if (value === null || value === undefined)
    return ''
  if (typeof value === 'object')
    return JSON.stringify(value)
  return String(value)
}

/** 复制右键单元格的内容，优先取页面显示文本 */
async function handleCopyCell() {
  const cell = targetCell.value

  if (!cell)
    return

  const renderedText = targetCellElement.value?.textContent?.trim() ?? ''

  const fallback = stringifyCellValue(cell.getValue())

  await copy(renderedText || fallback)
}

/** 当前单元格是否允许加入筛选草稿 */
const canFillFilter = computed(() => {
  const cellFilter = targetCell.value?.table.options.meta?.cellFilter

  return targetCell.value != null && cellFilter != null && cellFilter.enabled()
})

/** 把单元格原始值加入搜索草稿；对不上时只提示，不改条件 */
function handleFillFilter() {
  const cell = targetCell.value

  const cellFilter = cell?.table.options.meta?.cellFilter

  if (cell == null || cellFilter == null) {
    return
  }

  const filled = cellFilter.fill(cell.column.id, cell.getValue())

  if (!filled) {
    toast.info(t('dataTable.fillFilterUnsupported', {
      label: getColumnLabel(cell.column),
    }))
  }
}
</script>

<template>
  <!-- 表格右键菜单：复制内容、加入筛选、刷新列表，末尾再接业务自定义菜单项 -->
  <ContextMenu :modal="false">
    <ContextMenuTrigger
      as-child
      :disabled="!enableRowContextMenu"
      @contextmenu.capture="handleContextMenuCapture"
    >
      <slot />
    </ContextMenuTrigger>
    <ContextMenuContent
      v-if="enableRowContextMenu"
      class="w-40"
    >
      <ContextMenuItem
        :disabled="!targetCell"
        @select="handleCopyCell"
      >
        <Copy class="size-3.5" aria-hidden="true" />
        {{ t('dataTable.copyCell') }}
      </ContextMenuItem>
      <ContextMenuItem
        v-if="canFillFilter"
        @select="handleFillFilter"
      >
        <ListFilterPlus class="size-3.5" aria-hidden="true" />
        {{ t('dataTable.fillFilter') }}
      </ContextMenuItem>
      <ContextMenuItem v-if="showRefresh" @select="refresh">
        <RotateCw class="size-3.5" aria-hidden="true" />
        {{ t('dataTable.refresh') }}
      </ContextMenuItem>
      <template v-if="$slots['context-menu'] && targetRow">
        <ContextMenuSeparator class="data-table-context-separator" />
        <slot name="context-menu" :row="targetRow.original" />
      </template>
    </ContextMenuContent>
  </ContextMenu>
</template>

<style scoped>
/* 自定义操作可能全部隐藏，后面有实际菜单项时才保留分隔线 */
.data-table-context-separator:not(:has(~ [role^='menuitem'], ~ * [role^='menuitem'])) {
  display: none;
}
</style>
