<script setup lang="ts" generic="TRow extends RowData">
import type { RowData } from '@tanstack/vue-table'
import type { HTMLAttributes } from 'vue'
import type { DataTableInstance } from '../types'
import { X } from '@lucide/vue'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { Separator } from '@panova/ui/components/ui/separator'
import { cn } from '@panova/ui/lib/cn'
import { computed, inject } from 'vue'
import { useI18n } from 'vue-i18n'
import { DATA_TABLE_BULK_ANCHOR_KEY } from '../utils/tokens'

// 数据表格批量操作区
defineOptions({ name: 'DataTableBulkActions' })

const props = defineProps<Props>()

/** 批量按钮由调用方渲染，并接收选中行数据 */
defineSlots<{
  /** 批量按钮接收选中数量和原始行数据 */
  default?: (props: { selectedCount: number, rows: TRow[] }) => unknown
}>()

interface Props {
  /** TanStack Table 实例，用来读取选中行和重置选中状态 */
  table: DataTableInstance<TRow>
  /** 悬浮批量操作条的额外 CSS 类名 */
  class?: HTMLAttributes['class']
}

const { t } = useI18n()

/** DataTableRoot 提供的内容区底部挂载点 */
const rootAnchor = inject(DATA_TABLE_BULK_ANCHOR_KEY, undefined)

/** 挂载点：DataTableRoot 内容区底部；没有 DataTableRoot 时挂到 body，固定在页面底部 */
const target = rootAnchor ?? 'body'

/** 当前筛选结果中已选中的原始行 */
const selectedRows = computed(() =>
  props.table.getFilteredSelectedRowModel().rows.map(row => row.original),
)

/** 批量操作实际作用的行数 */
const selectedCount = computed(() => selectedRows.value.length)

/** 手动分页时过滤行模型只有当前页，优先使用 rowCount；本地分页则使用当前结果数 */
const totalCount = computed(() => props.table.options.rowCount ?? props.table.getFilteredRowModel().rows.length)
</script>

<template>
  <!-- 选中行后从表格底部浮出的批量操作条，显示选中数量并放批量按钮；挂载点在表格之后渲染，用 defer 等它出现 -->
  <Teleport :to="target" defer>
    <Transition
      enter-active-class="transition ease-out duration-200"
      enter-from-class="translate-y-8 opacity-0"
      enter-to-class="translate-y-0 opacity-100"
      leave-active-class="transition ease-in duration-150"
      leave-from-class="translate-y-0 opacity-100"
      leave-to-class="translate-y-8 opacity-0"
    >
      <div
        v-if="selectedCount > 0"
        :class="cn(
          'row w-max gap-tight rounded-lg border bg-popover px-base py-tight text-sm shadow-lg',
          rootAnchor ? 'pointer-events-auto max-w-full' : 'fixed bottom-base left-1/2 z-50 max-w-viewport-base -translate-x-1/2',
          props.class,
        )"
        role="region"
        :aria-label="t('dataTable.bulkActions')"
      >
        <!-- 已选数量 / 总数 -->
        <span class="shrink-0 px-tight whitespace-nowrap text-muted-foreground">
          {{ t('common.selected') }}
          <span class="font-semibold text-foreground">{{ selectedCount }}</span>
          <span class="text-muted-foreground/70"> / {{ totalCount }}</span>
        </span>

        <Separator orientation="vertical" class="h-5! shrink-0" />

        <!-- 外部传入的批量操作按钮 -->
        <div class="row min-w-0 flex-wrap gap-tight">
          <slot :selected-count="selectedCount" :rows="selectedRows" />
        </div>

        <Separator orientation="vertical" class="h-5! shrink-0" />

        <!-- 清空选中 -->
        <ActionIconButton
          :label="t('dataTable.clearSelection')"
          :tight="false"
          class="shrink-0 rounded-md"
          @click="props.table.resetRowSelection()"
        >
          <X aria-hidden="true" />
        </ActionIconButton>
      </div>
    </Transition>
  </Teleport>
</template>
