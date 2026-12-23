import type { LocalDateRange } from '@panova/framework/lib/dayjs'
import type { LocationQuery } from '@panova/framework/router'
import { dayjs } from '@panova/framework/lib/dayjs'
import { BUSINESS_DATE_ZONE, getActiveTimeZone } from '@panova/framework/lib/time-zone'
import { z } from 'zod'
import { decodeJobLogText } from '../shared'

export { formatJobDateTime as formatJobLogDateTime } from '../shared'

/** 清理日志表单的字段结构，校验文案在 form/schema.ts 中补充；任务 ID 为 0 表示分组内全部任务 */
export const jobLogClearFormSchema = z.object({
  jobGroup: z.number(),
  jobId: z.number(),
  type: z.number(),
})

/** 清理日志表单值，结构与提交参数一致 */
export type JobLogClearFormValues = z.infer<typeof jobLogClearFormSchema>

/** 任务入口携带的执行记录筛选条件 */
export interface JobLogRouteFilters {
  /** 任务所属执行器分组 */
  jobGroup: number
  /** 要查看的任务 ID */
  jobId: number
}

/**
 * 只接受任务入口携带的两个正整数，忽略空值、数组和无效 ID
 * @param query 当前路由查询参数
 */
export function readJobLogRouteFilters(query: LocationQuery): JobLogRouteFilters | undefined {
  if (typeof query.jobGroup !== 'string' || typeof query.jobId !== 'string'
    || !/^\d+$/.test(query.jobGroup) || !/^\d+$/.test(query.jobId)) {
    return undefined
  }

  const jobGroup = Number(query.jobGroup)

  const jobId = Number(query.jobId)

  return Number.isSafeInteger(jobGroup) && jobGroup > 0 && Number.isSafeInteger(jobId) && jobId > 0
    ? { jobGroup, jobId }
    : undefined
}

/**
 * 详情说明清理首尾空白，按行续读保留分块边界
 * @param message 调度或执行结果说明
 */
export function formatJobLogMessage(message?: string): string {
  return decodeJobLogText(message).trim()
}

/**
 * 将用户选择的起止时间转换为上海时区，按接口要求输出不带时区偏移的日期时间
 * @param range 选择器确认的起止时间
 */
export function toJobLogFilterTime(range?: LocalDateRange): string {
  if (!range?.start || !range.end)
    return ''

  // 输入按用户时区解释，转为上海时区后以年月日和时分秒提交
  const start = dayjs.tz(range.start, getActiveTimeZone()).tz(BUSINESS_DATE_ZONE).format('YYYY-MM-DD HH:mm:00')

  // 查询终点包含用户选择的整分钟
  const end = dayjs.tz(range.end, getActiveTimeZone()).tz(BUSINESS_DATE_ZONE).format('YYYY-MM-DD HH:mm:59')

  return `${start} - ${end}`
}
