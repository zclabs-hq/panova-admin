import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { I18nFn } from '@panova/framework/locales'
import type { CodeRuleResult } from '@panova/framework/service/api'
import { actionsColumn } from '@panova/framework/components/data-table'
import { toDisplayText } from '@panova/utils/display'
import { h } from 'vue'

/**
 * 编码规则列表的列，含名称、编码、预览、状态和操作，状态列由页面的 `cell-status` 插槽渲染以展示不兼容原因
 *
 * @param t 翻译函数
 * @returns 表格列
 */
export function createCodeRuleColumns(t: I18nFn): DataTableColumn<CodeRuleResult>[] {
  return [
    {
      id: 'ruleName',
      header: t('page.system.codeRule.column.name'),
      accessorKey: 'displayName',
      size: 220,
      enableSorting: false,
      meta: { align: 'left', headerAlign: 'center', ellipsis: true },
      cell: ({ row }) => h('span', { class: 'font-medium' }, row.original.displayName),
    },
    {
      accessorKey: 'ruleCode',
      header: t('page.system.codeRule.column.code'),
      size: 200,
      enableSorting: false,
      meta: { align: 'left', headerAlign: 'center', ellipsis: true },
      cell: ({ row }) => h('span', { class: 'font-mono text-description-muted' }, row.original.ruleCode),
    },
    {
      accessorKey: 'previewCode',
      header: t('page.system.codeRule.column.preview'),
      size: 240,
      enableSorting: false,
      meta: { align: 'left', headerAlign: 'center', ellipsis: true },
      cell: ({ row }) => h('span', { class: 'font-mono text-sm' }, toDisplayText(row.original.previewCode)),
    },
    {
      accessorKey: 'status',
      header: t('common.status'),
      size: 180,
      enableSorting: false,
    },
    actionsColumn(t, { size: 140 }),
  ]
}
