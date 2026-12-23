import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { UseDictReturn } from '@panova/framework/composables/useDict'
import type { I18nFn } from '@panova/framework/locales'
import type { SysPositionResult } from '@panova/framework/service/api'
import { actionsColumn, createdAtColumn } from '@panova/framework/components/data-table'
import { renderDictBadge } from '@panova/framework/lib/dict'
import { h } from 'vue'

/**
 * 创建岗位表格列，操作列由页面插槽渲染
 *
 * @param t i18n 翻译函数，列头文案取自它
 * @param statusDict 启停状态字典
 * @returns 岗位表格列配置
 */
export function createPositionColumns(t: I18nFn, statusDict: UseDictReturn): DataTableColumn<SysPositionResult>[] {
  return [
    {
      header: t('fields.name'),
      accessorKey: 'name',
      size: 200,
      meta: {
        align: 'left',
        headerAlign: 'center',
        ellipsis: true,
      },
      cell: ({ row }) => h('span', { class: 'font-medium' }, row.original.name),
    },
    {
      header: t('fields.code'),
      accessorKey: 'code',
      size: 160,
      meta: {
        align: 'left',
        headerAlign: 'center',
        ellipsis: true,
      },
    },
    {
      header: t('fields.abbr'),
      accessorKey: 'abbr',
      size: 140,
      meta: {
        ellipsis: true,
      },
    },
    {
      header: t('fields.sort'),
      accessorKey: 'sort',
      size: 100,
    },
    {
      header: t('common.status'),
      accessorKey: 'status',
      size: 100,
      cell: ({ row }) => renderDictBadge(statusDict, row.original.status),
    },
    createdAtColumn(t, { size: 180 }),
    actionsColumn(t, { size: 200 }),
  ]
}
