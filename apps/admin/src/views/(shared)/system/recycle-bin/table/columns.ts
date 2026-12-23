import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { I18nFn } from '@panova/framework/locales'
import type { RecycleBinResult } from '@panova/framework/service/api'
import { actionsColumn } from '@panova/framework/components/data-table'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { toDisplayText } from '@panova/utils/display'
import { formatRecycleBinSummaryPreview } from '../shared'

/**
 * 构建通用回收站列表的列定义
 *
 * @param t 国际化函数
 * @returns 回收站表格列定义数组
 */
export function createRecycleBinColumns(t: I18nFn): DataTableColumn<RecycleBinResult>[] {
  return [
    {
      id: 'bizType',
      header: t('page.system.recycleBin.bizType'),
      accessorKey: 'bizTypeLabel',
      size: 110,
    },
    {
      id: 'bizTarget',
      header: t('page.system.recycleBin.bizTarget'),
      accessorKey: 'bizTitle',
      size: 200,
      meta: {
        align: 'left',
        headerAlign: 'center',
        ellipsis: true,
      },
    },
    {
      id: 'snapshotSummary',
      header: t('page.system.recycleBin.summary'),
      accessorKey: 'snapshotSummary',
      size: 220,
      cell: ({ row }) => toDisplayText(formatRecycleBinSummaryPreview(row.original.snapshotSummary)),
      meta: {
        align: 'left',
        headerAlign: 'center',
        ellipsis: true,
      },
    },
    {
      id: 'deletedByName',
      header: t('page.system.recycleBin.deletedBy'),
      accessorKey: 'deletedByName',
      size: 110,
      cell: ({ row }) => toDisplayText(row.original.deletedByName),
    },
    {
      id: 'deletedAt',
      header: t('page.system.recycleBin.deletedAt'),
      accessorKey: 'deletedAt',
      size: 145,
      cell: ({ row }) => formatDisplayDateTime(row.original.deletedAt),
    },
    {
      id: 'expireAt',
      header: t('page.system.recycleBin.expireAt'),
      accessorKey: 'expireAt',
      size: 145,
      cell: ({ row }) => row.original.expireAt
        ? formatDisplayDateTime(row.original.expireAt)
        : t('page.system.recycleBin.permanent'),
    },
    {
      id: 'status',
      header: t('common.status'),
      accessorKey: 'status',
      size: 100,
    },
    actionsColumn(t, { size: 150 }),
  ]
}
