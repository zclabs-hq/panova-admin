import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { I18nFn } from '@panova/framework/locales'
import type { SystemFileResult } from '@panova/framework/service/api'
import { actionsColumn, createdAtColumn } from '@panova/framework/components/data-table'
import { toDisplayText } from '@panova/utils/display'
import { formatFileSize } from '@panova/utils/file'

/** 生成列时需要的显示名称函数 */
interface FileColumnOptions {
  /** 文件分类的显示名称 */
  typeLabel: (fileType: string) => string
  /** 文件来源的显示名称 */
  sourceLabel: (file: SystemFileResult) => string
  /** 存储实例的显示名称 */
  storageLabel: (code: string) => string
}

/**
 * 文件表格的列定义，列表和缩略图视图共用
 * @param t 翻译函数
 * @param options 分类、来源和存储的显示名称
 */
export function createFileColumns(t: I18nFn, options: FileColumnOptions): DataTableColumn<SystemFileResult>[] {
  return [
    {
      header: t('file.name'),
      accessorKey: 'originalName',
      size: 280,
      meta: { ellipsis: true, align: 'left', headerAlign: 'center' },
    },
    {
      header: t('file.type'),
      accessorKey: 'fileType',
      size: 100,
      cell: ({ row }) => options.typeLabel(row.original.fileType),
    },
    {
      header: t('file.size'),
      accessorKey: 'sizeBytes',
      size: 110,
      cell: ({ row }) => formatFileSize(row.original.sizeBytes),
    },
    {
      header: t('file.source'),
      id: 'source',
      size: 140,
      cell: ({ row }) => options.sourceLabel(row.original),
      meta: { ellipsis: true },
    },
    {
      header: t('file.businessNo'),
      accessorKey: 'businessNo',
      size: 170,
      cell: ({ row }) => toDisplayText(row.original.businessNo),
      meta: { ellipsis: true },
    },
    {
      header: t('file.storage'),
      accessorKey: 'storageCode',
      size: 150,
      cell: ({ row }) => options.storageLabel(row.original.storageCode),
    },
    createdAtColumn(t, { size: 180 }),
    actionsColumn(t, { size: 175 }),
  ]
}
