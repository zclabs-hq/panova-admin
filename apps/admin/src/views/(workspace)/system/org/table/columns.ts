import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { UseDictReturn } from '@panova/framework/composables/useDict'
import type { I18nFn } from '@panova/framework/locales'
import type { SysDeptTreeResult } from '@panova/framework/service/api'

import { actionsColumn } from '@panova/framework/components/data-table'
import { renderDictBadge } from '@panova/framework/lib/dict'

/**
 * 创建部门树表格列，带展开按钮的名称列和操作列由页面插槽渲染
 *
 * @param t i18n 翻译函数，列头文案取自它
 * @param statusDict 状态徽标使用的字典
 * @returns 部门树表格列配置
 */
export function createDeptColumns(
  t: I18nFn,
  statusDict: UseDictReturn,
): DataTableColumn<SysDeptTreeResult>[] {
  return [
    {
      header: t('fields.departmentName'),
      accessorKey: 'name',
      size: 240,
      meta: {
        align: 'left',
        headerAlign: 'center',
        ellipsis: true,
      },
    },
    {
      header: t('fields.departmentCode'),
      accessorKey: 'code',
      size: 180,
      meta: {
        align: 'left',
        headerAlign: 'center',
        ellipsis: true,
      },
    },
    {
      header: t('fields.sort'),
      accessorKey: 'sort',
      size: 90,
    },
    {
      header: t('common.status'),
      accessorKey: 'status',
      size: 100,
      cell: ({ row }) => renderDictBadge(statusDict, row.original.status),
    },
    actionsColumn(t, { size: 180 }),
  ]
}
