<script setup lang="ts" generic="TRow extends RowData">
import type { RowData } from '@tanstack/vue-table'
import type { DataTableHeaderInstance, DataTableInstance } from '../types'
import { TableCell, TableFooter, TableRow } from '@panova/ui/components/ui/table'
import { cn } from '@panova/ui/lib/cn'
import { toInputString } from '@panova/utils/value'
import { FlexRender } from '@tanstack/vue-table'
import { computed } from 'vue'
import { injectTableContext } from '../composables/useTableContext'
import { aggregateRows, inferAggregationFn } from '../utils/aggregation'
import { getTextAlignClass } from '../utils/alignment'
import { DENSITY_PRESETS } from '../utils/density'
import { getColumnLayoutStyle, getPinnedColumnClass, getSystemColumnSizeClass, isBeforeEndPinnedColumn } from '../utils/pinning'

// 数据表格底栏
defineOptions({ name: 'DataTableFooter' })

const props = defineProps<Props>()

/** 业务列可以覆盖默认聚合页脚 */
defineSlots<{
  /** 按列 ID 覆盖页脚，并提供当前页原始行 */
  [K in `footer-${string}`]?: (props: { header: DataTableHeaderInstance<TRow>, rows: TRow[] }) => unknown
}>()

interface Props {
  /** TanStack Table 实例 */
  table: DataTableInstance<TRow>
}

/** 外层 DataTableTable 提供的表格级状态 */
const { bordered, size } = injectTableContext()

/** 当前页表格行模型 */
const rows = computed(() => props.table.getRowModel().rows)

/** 当前页用于聚合的原始业务行 */
const originalRows = computed(() => rows.value.map(row => row.original))

/** 最后一级表头对应可见叶子列 */
const leafHeaders = computed(() => {
  const groups = props.table.getHeaderGroups()

  const lastGroup = groups[groups.length - 1]

  return lastGroup?.headers ?? []
})

/** 是否至少有一列声明页脚内容 */
const hasFooter = computed(() =>
  leafHeaders.value.some((header) => {
    const metaFooter = header.column.columnDef.meta?.footer

    return header.column.columnDef.footer != null || (metaFooter != null && metaFooter !== false)
  }),
)

/**
 * 生成业务列对应的页脚插槽名称
 * @param header 要生成插槽名的页脚表头
 */
function getFooterSlotName(header: DataTableHeaderInstance<TRow>): `footer-${string}` {
  return `footer-${header.column.id}`
}

/**
 * 解析列配置中的页脚定义，并计算当前页的聚合文本
 * @param header 需要计算页脚内容的表头
 */
function buildMetaFooterText(header: DataTableHeaderInstance<TRow>) {
  // 1. 未开启汇总、配置为固定文案或自定义汇总函数时直接返回对应结果
  const metaFooter = header.column.columnDef.meta?.footer

  if (metaFooter == null || metaFooter === false) {
    return ''
  }

  if (typeof metaFooter === 'string') {
    return metaFooter
  }

  if (typeof metaFooter === 'function') {
    const result = metaFooter(originalRows.value)

    return toInputString(result)
  }

  // 2. 按显式声明或自动推断的聚合函数计算当前列汇总值
  const fn = header.column.columnDef.meta?.aggregationFn
    ?? inferAggregationFn(rows.value, header.column.id)

  return fn
    ? aggregateRows(rows.value, header.column.id, fn)
    : ''
}

/** 按列 ID 缓存本次页脚聚合文本 */
const metaFooterTextByColumnId = computed(() => {
  const result = new Map<string, string>()

  for (const header of leafHeaders.value) {
    if (header.column.columnDef.meta?.footer != null) {
      result.set(header.column.id, buildMetaFooterText(header))
    }
  }
  return result
})
</script>

<template>
  <!-- 表格底栏：按当前页数据显示合计等汇总，没有汇总列就不出现 -->
  <TableFooter v-if="hasFooter" :class="cn('sticky bottom-0 z-30 bg-muted', !bordered && 'border-t-0')">
    <TableRow>
      <TableCell
        v-for="(header, headerIndex) in leafHeaders"
        :key="header.id"
        :style="getColumnLayoutStyle(header.column)"
        :class="cn(
          'right-(--data-table-column-right) left-(--data-table-column-left) w-(--data-table-column-width) min-w-(--data-table-column-width) bg-muted font-medium',
          'border-b-0',
          DENSITY_PRESETS[size].cell,
          getSystemColumnSizeClass(header.column),
          isBeforeEndPinnedColumn(leafHeaders, headerIndex) && 'border-r-0!',
          getTextAlignClass(header.column, 'cell'),
          getPinnedColumnClass(header.column, 'footer'),
        )"
      >
        <!-- 汇总单元格：优先业务插槽，否则用列自带 footer 或算出的聚合值 -->
        <slot
          :name="getFooterSlotName(header)"
          :header="header"
          :rows="originalRows"
        >
          <FlexRender
            v-if="header.column.columnDef.footer"
            :render="header.column.columnDef.footer"
            :props="header.getContext()"
          />
          <template v-else-if="header.column.columnDef.meta?.footer">
            {{ metaFooterTextByColumnId.get(header.column.id) ?? '' }}
          </template>
        </slot>
      </TableCell>
    </TableRow>
  </TableFooter>
</template>
