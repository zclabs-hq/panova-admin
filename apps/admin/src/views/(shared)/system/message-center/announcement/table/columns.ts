import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { UseDictReturn } from '@panova/framework/composables/useDict'
import type { I18nFn } from '@panova/framework/locales'
import type { AnnouncementResult } from '@panova/framework/service/api'
import { actionsColumn } from '@panova/framework/components/data-table'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { toDisplayText } from '@panova/utils/display'

/**
 * 公告管理的列；标题、状态、栏目和展示方式由页面插槽渲染
 *
 * @param t 翻译函数
 * @param readRequirementDict 阅读要求字典
 * @returns 表格列
 */
export function createAnnouncementColumns(t: I18nFn, readRequirementDict: UseDictReturn): DataTableColumn<AnnouncementResult>[] {
  return [
    {
      id: 'subject',
      header: t('page.system.announcement.column.title'),
      accessorKey: 'title',
      size: 280,
      meta: { align: 'left', headerAlign: 'center', ellipsis: true },
    },
    {
      accessorKey: 'sectionCode',
      header: t('page.system.announcement.column.section'),
      size: 110,
    },
    {
      accessorKey: 'status',
      header: t('common.status'),
      size: 110,
    },
    {
      accessorKey: 'displayModes',
      header: t('page.system.announcement.field.displayModes'),
      size: 240,
      enableSorting: false,
    },
    {
      accessorKey: 'readRequirement',
      header: t('page.system.announcement.column.readRequirement'),
      size: 110,
      cell: ({ row }) => readRequirementDict.label(row.original.readRequirement),
    },
    {
      accessorKey: 'publishDeptName',
      header: t('page.system.announcement.column.dept'),
      size: 120,
      meta: { ellipsis: true },
      cell: ({ row }) => toDisplayText(row.original.publishDeptName),
    },
    {
      id: 'publishTime',
      header: t('page.system.announcement.column.publishedAt'),
      accessorKey: 'publishedAt',
      size: 160,
      cell: ({ row }) => formatDisplayDateTime(row.original.publishedAt ?? row.original.scheduledAt),
    },
    {
      accessorKey: 'expireAt',
      header: t('page.system.announcement.column.expireAt'),
      size: 160,
      cell: ({ row }) => row.original.expireAt
        ? formatDisplayDateTime(row.original.expireAt)
        : t('page.system.announcement.longTerm'),
    },
    {
      accessorKey: 'createdByName',
      header: t('page.system.announcement.column.createdBy'),
      size: 110,
      meta: { ellipsis: true },
      cell: ({ row }) => toDisplayText(row.original.createdByName),
    },
    actionsColumn(t, { size: 150 }),
  ]
}
