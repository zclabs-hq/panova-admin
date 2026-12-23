import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { UseDictReturn } from '@panova/framework/composables/useDict'
import type { I18nFn } from '@panova/framework/locales'
import type { LoginSessionResult } from '@panova/framework/service/api'
import { actionsColumn } from '@panova/framework/components/data-table'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { formatLoginSessionClient } from '../shared'

/**
 * 登录会话表格列定义
 * 纯文本列直接在 cell 内取值，用户、状态、设备和操作列带徽标或交互，由 LoginSessionTable 的 cell-* 插槽渲染
 *
 * @param t 国际化函数
 * @param dicts 后台类型和结束原因的字典
 * @param dicts.contextType 后台类型字典
 * @param dicts.revokeReason 会话结束原因字典
 * @returns 登录会话表格的列定义数组
 */
export function createLoginSessionColumns(
  t: I18nFn,
  dicts: { contextType: UseDictReturn, revokeReason: UseDictReturn },
): DataTableColumn<LoginSessionResult>[] {
  return [
    {
      id: 'user',
      header: t('page.system.loginSession.user'),
      accessorKey: 'userId',
      size: 100,
      meta: {
        align: 'left',
        headerAlign: 'center',
      },
    },
    {
      id: 'context',
      header: t('page.system.loginSession.context.title'),
      accessorKey: 'contextType',
      size: 60,
      cell: ({ row }) => dicts.contextType.label(row.original.contextType),
    },
    {
      header: t('common.status'),
      accessorKey: 'status',
      size: 60,
    },
    {
      header: t('page.system.loginSession.device.title'),
      accessorKey: 'loginDevice',
      size: 60,
    },
    {
      id: 'client',
      header: t('page.system.loginSession.client'),
      accessorKey: 'clientIp',
      size: 220,
      cell: ({ row }) => formatLoginSessionClient(row.original),
      meta: {
        align: 'left',
        headerAlign: 'center',
        ellipsis: true,
      },
    },
    {
      id: 'loginTime',
      header: t('page.system.loginSession.loginTime'),
      accessorKey: 'createdAt',
      size: 120,
      cell: ({ row }) => formatDisplayDateTime(row.original.createdAt),
    },
    {
      header: t('page.system.loginSession.revokedAt'),
      accessorKey: 'revokedAt',
      size: 120,
      cell: ({ row }) => formatDisplayDateTime(row.original.revokedAt),
    },
    {
      header: t('page.system.loginSession.revokeReason.title'),
      accessorKey: 'revokeReason',
      size: 100,
      cell: ({ row }) => dicts.revokeReason.label(row.original.revokeReason),
    },
    actionsColumn(t, { size: 80 }),
  ]
}
