<script setup lang="ts" generic="TRow extends RowData">
import type { RowData } from '@tanstack/vue-table'
import type { DataTableHeaderInstance, DataTableInstance } from '../types'
import { ArrowDown, ArrowUp, ChevronsUpDown } from '@lucide/vue'
import { TableHead, TableHeader, TableRow } from '@panova/ui/components/ui/table'
import { cn } from '@panova/ui/lib/cn'
import { FlexRender } from '@tanstack/vue-table'
import { useColumnReorder } from '../composables/useColumnReorder'
import { injectTableContext } from '../composables/useTableContext'
import { getHeaderContentAlignClass, getTextAlignClass } from '../utils/alignment'
import { isActionsColumn } from '../utils/column'
import { DENSITY_PRESETS } from '../utils/density'
import { getColumnLayoutStyle, getPinnedColumnClass, getSystemColumnSizeClass, isBeforeEndPinnedColumn } from '../utils/pinning'
import DataTableColumnFilter from './DataTableColumnFilter.vue'
import DataTableColumnResizer from './DataTableColumnResizer.vue'

// 数据表格表头区
defineOptions({ name: 'DataTableHeader' })

const props = withDefaults(defineProps<Props>(), {
  enableColumnDrag: false,
})

/** 业务列可覆盖默认表头内容 */
defineSlots<{
  /** 按列 ID 覆盖表头，回传对应的表头实例 */
  [K in `header-${string}`]?: (props: { header: DataTableHeaderInstance<TRow> }) => unknown
}>()

interface Props {
  /** TanStack Table 实例 */
  table: DataTableInstance<TRow>
  /** 是否启用列拖拽 */
  enableColumnDrag?: boolean
}

/** 外层 DataTableTable 提供的表格级状态 */
const { bordered, size } = injectTableContext()

/** 列拖拽状态及排序回调 */
const drag = useColumnReorder<TRow>({
  enabled: () => props.enableColumnDrag,
  table: props.table,
})

/**
 * 生成业务列对应的表头插槽名称
 * @param header 要生成插槽名的表头
 */
function getHeaderSlotName(header: DataTableHeaderInstance<TRow>): `header-${string}` {
  return `header-${header.column.id}`
}

/** 升序和降序的图标映射 */
const sortIconMap = {
  asc: ArrowUp,
  desc: ArrowDown,
}

/**
 * 根据列当前排序状态选择对应的排序图标
 * @param header 要选择排序图标的表头
 */
function getSortIcon(header: DataTableHeaderInstance<TRow>) {
  const sorted = header.column.getIsSorted()

  return sorted ? sortIconMap[sorted] : ChevronsUpDown
}

/**
 * 点击可排序表头时委托给 TanStack Table 更新排序状态
 *
 * @param header 用户点击的表头
 * @param event 表头的点击事件
 */
function handleSortHeader(header: DataTableHeaderInstance<TRow>, event: MouseEvent) {
  header.column.getToggleSortingHandler()?.(event)
}

/**
 * 生成可排序表头的 `aria-sort` 值
 *
 * @param header 目标表头
 * @returns `ascending`、`descending` 或 `none`；不可排序列返回 undefined
 */
function getAriaSort(header: DataTableHeaderInstance<TRow>): 'ascending' | 'descending' | 'none' | undefined {
  if (!header.column.getCanSort()) {
    return undefined
  }

  const sorted = header.column.getIsSorted()

  if (sorted === 'asc') {
    return 'ascending'
  }
  if (sorted === 'desc') {
    return 'descending'
  }
  return 'none'
}

/**
 * 用 Enter 或 Space 触发表头排序
 *
 * @param header 获得焦点的表头
 * @param event 表头的键盘事件
 */
function handleSortKeydown(header: DataTableHeaderInstance<TRow>, event: KeyboardEvent) {
  if (!header.column.getCanSort() || (event.key !== 'Enter' && event.key !== ' ')) {
    return
  }
  event.preventDefault()
  header.column.getToggleSortingHandler()?.(event)
}
</script>

<template>
  <!-- 表头：渲染每列标题，管排序、列宽拖动、列拖拽和筛选按钮 -->
  <TableHeader class="bg-muted">
    <TableRow
      v-for="headerGroup in props.table.getHeaderGroups()"
      :key="headerGroup.id"
    >
      <TableHead
        v-for="(header, headerIndex) in headerGroup.headers"
        :key="header.id"
        :colspan="header.colSpan"
        :data-column-kind="header.column.columnDef.meta?.kind"
        :draggable="drag.canDrag(header) ? true : undefined"
        :tabindex="header.column.getCanSort() ? 0 : undefined"
        :aria-sort="getAriaSort(header)"
        :style="getColumnLayoutStyle(header.column)"
        :class="cn(
          'group relative right-(--data-table-column-right) left-(--data-table-column-left) w-(--data-table-column-width) min-w-(--data-table-column-width) align-middle text-sm whitespace-nowrap *:[[role=checkbox]]:mx-auto *:[[role=checkbox]]:translate-y-0!',
          // 表头吸顶；z-30 盖过 z-20 的固定列单元格，固定列表头由 pinning 提升到 z-40
          'sticky top-0 z-30 bg-muted',
          DENSITY_PRESETS[size].header,
          getSystemColumnSizeClass(header.column),
          isActionsColumn(header.column) && 'overflow-hidden',
          !bordered && 'border-b-0',
          isBeforeEndPinnedColumn(headerGroup.headers, headerIndex) && 'border-r-0!',
          getTextAlignClass(header.column, 'header'),
          getPinnedColumnClass(header.column, 'header'),
          header.column.getCanSort() && 'cursor-pointer focus-ring select-none focus-visible:ring-inset',
          drag.canDrag(header) && 'cursor-grab active:cursor-grabbing',
          drag.draggingColumnId.value === header.column.id && 'opacity-50',
          drag.dropTargetColumnId.value === header.column.id
            && drag.draggingColumnId.value
            && drag.draggingColumnId.value !== header.column.id
            && 'bg-primary/10 after:absolute after:inset-y-0 after:left-0 after:w-0.5 after:bg-primary/50',
        )"
        @click="handleSortHeader(header, $event)"
        @keydown="(e: KeyboardEvent) => handleSortKeydown(header, e)"
        @mousedown.capture="(e: MouseEvent) => drag.handlePointerDown(header, e)"
        @touchstart.capture="(e: TouchEvent) => drag.handlePointerDown(header, e)"
        @dragstart="(e: DragEvent) => drag.handleDragStart(header, e)"
        @dragover="(e: DragEvent) => drag.handleDragOver(header, e)"
        @drop="(e: DragEvent) => drag.handleDrop(header, e)"
        @dragend="drag.handleDragEnd()"
        @dragleave="drag.handleDragLeave()"
      >
        <!-- 表头内容：标题、排序图标和筛选按钮 -->
        <template v-if="!header.isPlaceholder">
          <slot :name="getHeaderSlotName(header)" :header="header">
            <div
              :class="cn(
                'row-inline w-full gap-1',
                getHeaderContentAlignClass(header.column),
              )"
            >
              <FlexRender :render="header.column.columnDef.header" :props="header.getContext()" />
              <component
                :is="getSortIcon(header)"
                v-if="header.column.getCanSort()"
                class="size-3.5 text-muted-foreground"
                aria-hidden="true"
              />
              <!-- 触屏设备没有鼠标悬停事件，始终显示筛选按钮 -->
              <DataTableColumnFilter
                v-if="header.column.getCanFilter()"
                :column="header.column"
                class="opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 aria-[expanded=true]:opacity-100 data-[active=true]:opacity-100 pointer-coarse:opacity-100"
                @click.stop
              />
            </div>
          </slot>
        </template>

        <!-- 列宽拖动手柄 -->
        <DataTableColumnResizer :header="header" />
      </TableHead>
    </TableRow>
  </TableHeader>
</template>
