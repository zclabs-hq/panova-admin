import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { I18nFn } from '@panova/framework/locales'

import type { RoleAssignedUserResult } from '@panova/framework/service/api'

/**
 * 平台角色已授权用户只读列表列
 *
 * @param t 国际化函数
 * @returns 授权用户表格的列定义数组
 */
export function createRoleUserColumns(t: I18nFn): DataTableColumn<RoleAssignedUserResult>[] {
  return [
    {
      header: t('fields.account'),
      accessorKey: 'account',
      meta: {
        align: 'left',
        cellClass: 'font-mono',
        ellipsis: true,
        headerAlign: 'center',
      },
    },
    {
      header: t('fields.realName'),
      accessorKey: 'realName',
      meta: {
        ellipsis: true,
      },
    },
  ]
}
