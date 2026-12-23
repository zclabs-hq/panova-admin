import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { I18nFn } from '@panova/framework/locales'
import type { LogExceptionGroupResult, LogExceptionResult } from '@panova/framework/service/api'
import { actionsColumn } from '@panova/framework/components/data-table'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { shortenFingerprint } from '../shared'

/**
 * 逐条列表先展示异常消息和追踪标识，类名与指纹用于进一步定位
 * @param t 当前语言的翻译函数
 */
export function createLogExceptionColumns(t: I18nFn): DataTableColumn<LogExceptionResult>[] {
  return [
    {
      header: t('page.log.exception.message'),
      accessorKey: 'message',
      size: 290,
      meta: { ellipsis: true, align: 'left', headerAlign: 'center' },
    },
    {
      header: t('page.log.exceptionType.title'),
      accessorKey: 'exceptionType',
      size: 85,
    },
    {
      header: t('page.log.traceId'),
      accessorKey: 'traceId',
      size: 285,
    },
    {
      header: t('page.log.module'),
      accessorKey: 'module',
      size: 110,
    },
    {
      header: t('page.log.occurredAt'),
      accessorKey: 'occurredAt',
      size: 165,
      /**
       * 将发生时间转换为页面使用的日期时间格式
       * @param root0 表格渲染器传入的单元格上下文
       * @param root0.row 当前异常日志行模型
       */
      cell: ({ row }) => formatDisplayDateTime(row.original.occurredAt),
    },
    {
      header: t('page.log.exception.exceptionClass'),
      accessorKey: 'exceptionClass',
      size: 220,
      meta: { ellipsis: true, align: 'left', headerAlign: 'center' },
    },
    {
      header: t('page.log.exception.fingerprint'),
      accessorKey: 'fingerprint',
      size: 145,
      /**
       * 缩短列表中的指纹文本，完整值仍保留在记录中
       * @param root0 表格渲染器传入的单元格上下文
       * @param root0.row 当前异常日志行模型
       */
      cell: ({ row }) => shortenFingerprint(row.original.fingerprint),
    },
    actionsColumn(t, { size: 80 }),
  ]
}

/**
 * 分组列表先展示最近一次消息和发生次数，时间列用于判断异常是否仍在出现
 * @param t 当前语言的翻译函数
 */
export function createLogExceptionGroupColumns(t: I18nFn): DataTableColumn<LogExceptionGroupResult>[] {
  return [
    {
      header: t('page.log.exception.latestMessage'),
      accessorKey: 'latestMessage',
      size: 280,
      meta: { ellipsis: true, align: 'left', headerAlign: 'center' },
    },
    {
      header: t('page.log.exception.occurrences'),
      accessorKey: 'occurrences',
      size: 70,
    },
    {
      header: t('page.log.exceptionType.title'),
      accessorKey: 'exceptionType',
      size: 100,
    },
    {
      header: t('page.log.exception.lastSeen'),
      accessorKey: 'lastSeen',
      size: 165,
      /**
       * 显示该异常最近一次出现的时间
       * @param root0 表格渲染器传入的单元格上下文
       * @param root0.row 当前异常日志行模型
       */
      cell: ({ row }) => formatDisplayDateTime(row.original.lastSeen),
    },
    {
      header: t('page.log.exception.firstSeen'),
      accessorKey: 'firstSeen',
      size: 165,
      /**
       * 显示该异常第一次出现的时间
       * @param root0 表格渲染器传入的单元格上下文
       * @param root0.row 当前异常日志行模型
       */
      cell: ({ row }) => formatDisplayDateTime(row.original.firstSeen),
    },
    {
      header: t('page.log.exception.exceptionClass'),
      accessorKey: 'exceptionClass',
      size: 200,
      meta: { ellipsis: true, align: 'left', headerAlign: 'center' },
    },
    {
      header: t('page.log.exception.fingerprint'),
      accessorKey: 'fingerprint',
      size: 140,
      /**
       * 缩短列表中的指纹文本，完整值仍保留在记录中
       * @param root0 表格渲染器传入的单元格上下文
       * @param root0.row 当前异常日志行模型
       */
      cell: ({ row }) => shortenFingerprint(row.original.fingerprint),
    },
    actionsColumn(t, { size: 80 }),
  ]
}
