import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { I18nFn } from '@panova/framework/locales'
import type { LogOperationResult } from '@panova/framework/service/api'
import { actionsColumn } from '@panova/framework/components/data-table'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { toDisplayText } from '@panova/utils/display'

/**
 * 按发生时间展示业务操作，累计耗时不表示单个方法的执行时长
 * @param t 当前语言的翻译函数
 */
export function createLogOperationColumns(t: I18nFn): DataTableColumn<LogOperationResult>[] {
  return [
    {
      header: t('page.log.occurredAt'),
      accessorKey: 'occurredAt',
      size: 165,
      cell: ({ row }) => formatDisplayDateTime(row.original.occurredAt),
    },
    {
      header: t('page.log.operation.bizNo'),
      accessorKey: 'bizNo',
      size: 160,
      meta: { ellipsis: true, align: 'left', headerAlign: 'center' },
    },
    {
      header: t('page.log.operation.content'),
      accessorKey: 'content',
      size: 240,
      meta: { ellipsis: true, align: 'left', headerAlign: 'center' },
    },
    {
      id: 'actor',
      header: t('page.log.actor'),
      accessorKey: 'actorName',
      size: 105,
      cell: ({ row }) => toDisplayText(row.original.actorName || row.original.actorId),
    },
    {
      header: t('page.log.reason'),
      accessorKey: 'reason',
      size: 240,
      meta: { ellipsis: true, align: 'left', headerAlign: 'center' },
    },
    actionsColumn(t, { size: 80 }),
  ]
}
