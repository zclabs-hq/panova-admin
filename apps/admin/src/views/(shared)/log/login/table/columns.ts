import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { I18nFn } from '@panova/framework/locales'
import type { LogLoginResult } from '@panova/framework/service/api'
import { actionsColumn } from '@panova/framework/components/data-table'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { formatLogClient } from '../../shared'

/**
 * 先展示账号、登录动作和结果，避免短字段挤占追踪标识与客户端信息的空间
 * @param t 当前语言的翻译函数
 */
export function createLogLoginColumns(t: I18nFn): DataTableColumn<LogLoginResult>[] {
  return [
    {
      header: t('page.log.login.account'),
      accessorKey: 'account',
      size: 110,
      meta: { ellipsis: true, align: 'left', headerAlign: 'center' },
    },
    {
      header: t('page.log.loginAction.title'),
      accessorKey: 'action',
      size: 95,
    },
    {
      header: t('page.log.result.title'),
      accessorKey: 'result',
      size: 70,
    },
    {
      header: t('page.log.traceId'),
      accessorKey: 'traceId',
      size: 285,
    },
    {
      header: t('page.log.occurredAt'),
      accessorKey: 'occurredAt',
      size: 165,
      /**
       * 将发生时间转换为页面使用的日期时间格式
       * @param root0 表格渲染器传入的单元格上下文
       * @param root0.row 当前登录日志行模型
       */
      cell: ({ row }) => formatDisplayDateTime(row.original.occurredAt),
    },
    {
      id: 'device',
      header: t('page.log.login.device'),
      accessorKey: 'loginDevice',
      size: 85,
    },
    {
      id: 'client',
      header: t('page.log.client'),
      accessorKey: 'clientIp',
      size: 160,
      /**
       * 组合展示客户端 IP 与归属地
       * @param root0 表格渲染器传入的单元格上下文
       * @param root0.row 当前登录日志行模型
       */
      cell: ({ row }) => formatLogClient(row.original.clientIp, row.original.clientRegion),
      meta: { ellipsis: true, align: 'left', headerAlign: 'center' },
    },
    actionsColumn(t, { size: 80 }),
  ]
}
