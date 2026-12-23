import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { I18nFn } from '@panova/framework/locales'
import type { LogDataChangeResult } from '@panova/framework/service/api'
import { actionsColumn } from '@panova/framework/components/data-table'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { toDisplayText } from '@panova/utils/display'

/**
 * 数据表与记录 ID 对应筛选条件，追踪标识用于关联一次请求
 * @param t 当前语言的翻译函数
 */
export function createLogDataChangeColumns(t: I18nFn): DataTableColumn<LogDataChangeResult>[] {
  return [
    {
      header: t('page.log.dataChange.tableName'),
      accessorKey: 'tableName',
      size: 140,
      meta: { ellipsis: true, align: 'left', headerAlign: 'center' },
    },
    {
      header: t('page.log.dataChange.rowId'),
      accessorKey: 'rowId',
      size: 195,
      meta: { ellipsis: true },
    },
    {
      header: t('page.log.changeKind.title'),
      accessorKey: 'changeKind',
      size: 85,
    },
    {
      header: t('page.log.traceId'),
      accessorKey: 'traceId',
      size: 285,
    },
    {
      id: 'fields',
      header: t('page.log.dataChange.fields'),
      accessorKey: 'changedFields',
      size: 220,
      /**
       * 用逗号分隔变化字段，未提供字段时显示占位符
       * @param root0 表格渲染器传入的单元格上下文
       * @param root0.row 当前数据变更日志行模型
       */
      cell: ({ row }) => toDisplayText(row.original.changedFields?.join(', ')),
      meta: { ellipsis: true, align: 'left', headerAlign: 'center' },
    },
    {
      id: 'actor',
      header: t('page.log.actor'),
      accessorKey: 'actorName',
      size: 105,
      /**
       * 优先显示操作人姓名，缺失时显示操作人 ID
       * @param root0 表格渲染器传入的单元格上下文
       * @param root0.row 当前数据变更日志行模型
       */
      cell: ({ row }) => toDisplayText(row.original.actorName || row.original.actorId),
    },
    {
      header: t('page.log.occurredAt'),
      accessorKey: 'occurredAt',
      size: 165,
      /**
       * 将发生时间转换为页面使用的日期时间格式
       * @param root0 表格渲染器传入的单元格上下文
       * @param root0.row 当前数据变更日志行模型
       */
      cell: ({ row }) => formatDisplayDateTime(row.original.occurredAt),
    },
    {
      header: t('page.log.source.title'),
      accessorKey: 'source',
      size: 75,
    },
    actionsColumn(t, { size: 80 }),
  ]
}
