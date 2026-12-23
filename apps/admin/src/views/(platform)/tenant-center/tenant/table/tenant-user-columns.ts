import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { UseDictReturn } from '@panova/framework/composables/useDict'
import type { I18nFn } from '@panova/framework/locales'
import type { TenantUserRow } from '@panova/framework/service/api'
import { actionsColumn } from '@panova/framework/components/data-table'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { renderDictBadge } from '@panova/framework/lib/dict'

/**
 * 状态列只显示徽标，启停切换放在操作列
 * 操作列还包含代入和移除等成员操作
 * 当前成员接口未返回角色，获取真实数据前暂不在表格中填充角色列
 *
 * @param t 国际化函数
 * @param statusDict 启停状态字典
 * @returns 成员表格的列定义数组
 */
export function createTenantUserColumns(t: I18nFn, statusDict: UseDictReturn): DataTableColumn<TenantUserRow>[] {
  return [
    {
      id: 'member',
      header: t('page.system.tenant.userTable.member'),
      accessorKey: 'account',
      meta: {
        align: 'left',
        headerAlign: 'center',
        cellClass: 'font-medium',
        ellipsis: true,
      },
    },
    {
      header: t('fields.realName'),
      accessorKey: 'realName',
      meta: {
        align: 'left',
        headerAlign: 'center',
        ellipsis: true,
      },
    },
    {
      header: t('fields.phone'),
      accessorKey: 'phone',
    },
    {
      header: t('common.status'),
      accessorKey: 'status',
      size: 72,
      cell: ({ row }) => renderDictBadge(statusDict, row.original.status),
    },
    {
      header: t('page.system.tenant.userTable.lastLoginTime'),
      accessorKey: 'lastLoginTime',
      cell: context => formatDisplayDateTime(context.row.original.lastLoginTime),
      meta: {
        cellClass: 'text-muted-foreground',
      },
    },
    {
      header: t('page.system.tenant.userTable.joinedAt'),
      accessorKey: 'joinedAt',
      cell: context => formatDisplayDateTime(context.row.original.joinedAt),
      meta: {
        cellClass: 'text-muted-foreground',
      },
    },
    actionsColumn(t, { size: 200 }),
  ]
}
