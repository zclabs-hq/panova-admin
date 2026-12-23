import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { I18nFn } from '@panova/framework/locales'
import type { JobLogResult } from '#/service/api'
import { actionsColumn } from '@panova/framework/components/data-table'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { h } from 'vue'
import { JOB_RESULT_CODE } from '#/enums'
import { formatJobLogDateTime } from '../shared'

/**
 * 将原生调度/执行码映射为可读状态，并在 title 中保留代码
 * @param t 当前语言文案
 * @param code 原生结果码
 * @param pendingKey 当前阶段尚未完成时的文案键
 */
function resultBadge(t: I18nFn, code: number, pendingKey: 'page.job.logNotTriggered' | 'page.job.logNotFinished') {
  const state = code === JOB_RESULT_CODE.SUCCESS
    ? 'success'
    : code > JOB_RESULT_CODE.PENDING
      ? 'failed'
      : 'pending'

  const tone = state === 'success'
    ? TONE_CLASS.success
    : state === 'failed'
      ? TONE_CLASS.destructive
      : TONE_CLASS.muted

  const label = state === 'success'
    ? t('page.job.success')
    : state === 'failed'
      ? t('page.job.failed')
      : t(pendingKey)

  return h('span', {
    class: [BADGE_BASE_CLASS, tone],
    title: String(code),
  }, label)
}

/**
 * 执行记录列定义；长地址填充剩余空间，操作列保留图标宽度
 * @param t 当前语言文案
 * @param compact 小屏使用紧凑操作列
 */
export function createJobLogColumns(t: I18nFn, compact: boolean): DataTableColumn<JobLogResult>[] {
  // 两个行操作图标在旧持久化窄列配置下仍完整可见
  const actionWidth = compact ? 88 : 96

  return [
    {
      accessorKey: 'id',
      header: 'ID',
      size: 80,
      minSize: 72,
    },
    {
      accessorKey: 'jobId',
      header: t('page.job.task'),
      size: 92,
      minSize: 80,
    },
    {
      accessorKey: 'executorAddress',
      header: t('page.job.addresses'),
      size: 220,
      minSize: 160,
      meta: { align: 'left', headerAlign: 'center', ellipsis: true },
    },
    {
      accessorKey: 'triggerTime',
      header: t('page.job.triggerTime'),
      size: 176,
      cell: ctx => formatJobLogDateTime(ctx.row.original.triggerTime),
    },
    {
      accessorKey: 'triggerCode',
      header: t('page.job.triggerResult'),
      size: 116,
      cell: ctx => resultBadge(t, ctx.row.original.triggerCode, 'page.job.logNotTriggered'),
    },
    {
      accessorKey: 'handleTime',
      header: t('page.job.handleTime'),
      size: 176,
      cell: ctx => formatJobLogDateTime(ctx.row.original.handleTime),
    },
    {
      accessorKey: 'handleCode',
      header: t('page.job.handleResult'),
      size: 116,
      cell: ctx => resultBadge(t, ctx.row.original.handleCode, 'page.job.logNotFinished'),
    },
    actionsColumn<JobLogResult>(t, { size: actionWidth, minSize: actionWidth }),
  ]
}
