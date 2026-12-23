import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { UseDictReturn } from '@panova/framework/composables/useDict'
import type { I18nFn } from '@panova/framework/locales'
import type { MessageResult } from '@panova/framework/service/api'
import { actionsColumn } from '@panova/framework/components/data-table'
import { MESSAGE_STATUS } from '@panova/framework/enums'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { toDisplayText } from '@panova/utils/display'
import { getMessageRecordTitle } from '../shared/record-title'

/**
 * 发送记录的列；标题、状态和投递统计带徽标或多段文字，由页面插槽渲染
 *
 * @param t 翻译函数
 * @param dicts 来源和渠道字典
 * @param dicts.sourceType 消息来源字典
 * @param dicts.channel 消息渠道字典
 * @returns 表格列
 */
export function createMessageRecordColumns(t: I18nFn, dicts: { sourceType: UseDictReturn, channel: UseDictReturn }): DataTableColumn<MessageResult>[] {
  return [
    {
      id: 'subject',
      header: t('page.system.messageRecord.column.subject'),
      accessorFn: getMessageRecordTitle,
      size: 320,
      meta: { align: 'left', headerAlign: 'center', ellipsis: true },
    },
    {
      accessorKey: 'sourceType',
      header: t('page.system.messageRecord.column.source'),
      size: 100,
      cell: ({ row }) => dicts.sourceType.label(row.original.sourceType),
    },
    {
      id: 'channels',
      header: t('page.system.messageRecord.column.channels'),
      accessorKey: 'requestedChannels',
      size: 140,
      meta: { ellipsis: true },
      cell: ({ row }) => (row.original.requestedChannels ?? [])
        .map(channel => dicts.channel.label(channel))
        .join(t('common.listSeparator')) || t('page.system.messageRecord.allChannels'),
    },
    {
      accessorKey: 'status',
      header: t('common.status'),
      size: 110,
    },
    {
      id: 'result',
      header: t('page.system.messageRecord.column.result'),
      accessorKey: 'receiverCount',
      size: 160,
    },
    {
      id: 'sendAt',
      header: t('page.system.messageRecord.column.sendAt'),
      accessorFn: row => row.status === MESSAGE_STATUS.SCHEDULED
        ? row.sendAt
        : [MESSAGE_STATUS.PROCESSING, MESSAGE_STATUS.COMPLETED, MESSAGE_STATUS.PARTIAL_FAILED].includes(row.status)
            ? row.sentAt
            : undefined,
      size: 180,
      cell: ({ getValue }) => formatDisplayDateTime(String(getValue() ?? '')),
    },
    {
      accessorKey: 'createdByName',
      header: t('page.system.messageRecord.column.createdBy'),
      size: 110,
      meta: { ellipsis: true },
      cell: ({ row }) => toDisplayText(row.original.createdByName),
    },
    actionsColumn(t, { size: 90 }),
  ]
}
