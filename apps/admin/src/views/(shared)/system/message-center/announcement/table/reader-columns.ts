import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { I18nFn } from '@panova/framework/locales'
import type { AnnouncementReaderResult } from '@panova/framework/service/api'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'

/**
 * 阅读明细列，回执相关列只在公告要求回执时出现
 * @param t 翻译函数
 * @param needsReceipt 是否需要回执
 * @returns 人员、状态和时间列
 */
export function createAnnouncementReaderColumns(t: I18nFn, needsReceipt: boolean): DataTableColumn<AnnouncementReaderResult>[] {
  return [
    {
      accessorKey: 'userName',
      header: t('page.system.announcement.stats.person'),
      size: 180,
      meta: { align: 'left', headerAlign: 'center', ellipsis: true },
    },
    {
      id: 'readState',
      header: t('page.system.announcement.stats.readState'),
      size: 80,
    },
    {
      accessorKey: 'readAt',
      header: t('page.system.announcement.stats.readAt'),
      size: 160,
      cell: ({ row }) => formatDisplayDateTime(row.original.readAt),
    },
    ...(needsReceipt
      ? [
          {
            id: 'receiptState',
            header: t('page.system.announcement.stats.receiptState'),
            size: 110,
          },
          {
            accessorKey: 'receiptAt',
            header: t('page.system.announcement.stats.receiptTime'),
            size: 160,
            cell: ({ row }: { row: { original: AnnouncementReaderResult } }) => formatDisplayDateTime(row.original.receiptAt),
          },
        ]
      : []),
    {
      accessorKey: 'current',
      header: t('page.system.announcement.stats.scope'),
      size: 100,
    },
  ]
}
