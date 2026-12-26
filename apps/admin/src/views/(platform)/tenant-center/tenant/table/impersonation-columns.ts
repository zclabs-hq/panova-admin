import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { UseDictReturn } from '@panova/framework/composables/useDict'
import type { I18nFn } from '@panova/framework/locales'
import type { ImpersonationSessionResult } from '@panova/framework/service/api'
import { actionsColumn } from '@panova/framework/components/data-table'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { renderDictBadge } from '@panova/framework/lib/dict'
import { formatIpRegion, toDisplayText } from '@panova/utils/display'
import { h } from 'vue'

/**
 * 租户代入记录列
 *
 * @param t 国际化函数
 * @param statusDict 代入状态字典
 * @returns 代入记录表格的列定义数组
 */
export function createImpersonationColumns(t: I18nFn, statusDict: UseDictReturn): DataTableColumn<ImpersonationSessionResult>[] {
  return [
    {
      id: 'actor',
      header: t('page.system.tenant.impersonation.actor'),
      cell: ({ row }) => h('div', { class: 'col min-w-0 gap-0.5' }, [
        h('span', { class: 'truncate font-medium' }, toDisplayText(row.original.actorRealName)),
        h('span', { class: 'truncate font-mono text-caption-muted' }, toDisplayText(row.original.actorAccount)),
      ]),
    },
    {
      id: 'target',
      header: t('page.system.tenant.impersonation.target'),
      cell: ({ row }) => h('div', { class: 'col min-w-0 gap-0.5' }, [
        h('span', { class: 'truncate font-medium' }, toDisplayText(row.original.targetRealName)),
        h('span', { class: 'truncate font-mono text-caption-muted' }, toDisplayText(row.original.targetAccount)),
      ]),
    },
    {
      header: t('page.system.tenant.impersonation.reason'),
      accessorKey: 'reason',
      meta: {
        align: 'left',
        ellipsis: true,
        headerAlign: 'center',
      },
    },
    {
      header: t('common.status'),
      accessorKey: 'status',
      cell: ({ row }) => renderDictBadge(statusDict, row.original.status),
    },
    {
      header: t('page.system.tenant.impersonation.startedAt'),
      accessorKey: 'startedAt',
      cell: ({ row }) => h('span', { class: 'text-description-muted' }, formatDisplayDateTime(row.original.startedAt)),
    },
    {
      header: t('page.system.tenant.impersonation.endedAt'),
      accessorKey: 'endedAt',
      cell: ({ row }) => h('span', { class: 'text-description-muted' }, formatDisplayDateTime(row.original.endedAt)),
    },
    {
      id: 'client',
      header: t('page.system.tenant.impersonation.client'),
      cell: ({ row }) => h('div', { class: 'col min-w-0 gap-0.5' }, [
        h('span', { class: 'truncate font-mono text-xs' }, toDisplayText(row.original.clientIp)),
        h('span', { class: 'truncate text-caption-muted' }, toDisplayText(formatIpRegion(row.original.clientRegion))),
      ]),
    },
    {
      header: t('page.system.tenant.impersonation.endReason'),
      accessorKey: 'endReason',
      meta: {
        ellipsis: true,
      },
    },
    actionsColumn(t, { size: 100 }),
  ]
}
