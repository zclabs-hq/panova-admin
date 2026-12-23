import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { I18nFn } from '@panova/framework/locales'
import type { LogApiResult } from '@panova/framework/service/api'
import { actionsColumn } from '@panova/framework/components/data-table'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { toDisplayText } from '@panova/utils/display'

/**
 * 先展示接口身份和调用结果，技术详情保留在抽屉
 * @param t 当前语言的翻译函数
 */
export function createLogApiColumns(t: I18nFn): DataTableColumn<LogApiResult>[] {
  return [
    {
      header: t('page.log.api.startedAt'),
      accessorKey: 'startedAt',
      size: 165,
      cell: ({ row }) => formatDisplayDateTime(row.original.startedAt),
    },
    {
      header: t('page.log.actionName'),
      accessorKey: 'actionName',
      size: 200,
      cell: ({ row }) => toDisplayText(row.original.actionName || row.original.route || row.original.path),
      meta: { ellipsis: true, align: 'left', headerAlign: 'center' },
    },
    {
      header: t('page.log.result.title'),
      accessorKey: 'result',
      size: 70,
    },
    {
      header: t('page.log.api.method'),
      accessorKey: 'method',
      size: 75,
    },
    {
      header: t('page.log.api.httpStatus'),
      accessorKey: 'httpStatus',
      size: 95,
    },
    {
      header: t('page.log.durationMs'),
      accessorKey: 'durationMs',
      size: 100,
    },
    {
      id: 'actor',
      header: t('page.log.actor'),
      accessorKey: 'actorName',
      size: 105,
      cell: ({ row }) => toDisplayText(row.original.actorName || row.original.actorId),
    },
    {
      header: t('page.log.api.path'),
      accessorKey: 'path',
      size: 220,
      meta: { ellipsis: true, align: 'left', headerAlign: 'center' },
    },
    actionsColumn(t, { size: 80 }),
  ]
}
