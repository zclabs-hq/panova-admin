import type { LocalDateRange } from '@panova/framework/lib/dayjs'
import type { InstantRange } from '@panova/framework/service/api'
import { DATETIME_PICKER_FORMAT, toBusinessDateTime, toInstantString } from '@panova/framework/lib/dayjs'

/** 日志查询使用的 UTC 起止时间 */
export interface LogTimeRange {
  /** 查询起始时间，包含该时刻 */
  from: string
  /** 查询结束时间，不包含该时刻 */
  to: string
}

/**
 * 从已应用请求参数读取关联跳转使用的起止时间
 * @param recordedAt 当前已应用请求中的日志时间区间，使用起止瞬间表示
 */
export function toLogTimeRange(recordedAt: readonly [string, string] | undefined): LogTimeRange {
  return {
    from: recordedAt?.[0] ?? '',
    to: recordedAt?.[1] ?? '',
  }
}

/**
 * 选择器的时间范围转成接口的半开时间范围；未选择时不传，由后端按近 7 天查询
 * @param range 选择器确认的起止时间
 */
export function toRecordedAt(range?: LocalDateRange): InstantRange | undefined {
  return range?.start && range.end
    ? [
        toInstantString(range.start),
        toInstantString(range.end),
      ]
    : undefined
}

/**
 * 关联跳转带来的起止时间转成选择器的本地时间，缺少任一端时视为未选择
 * @param range 地址栏中的起止时间
 */
export function toLocalTimeRange(range: Partial<LogTimeRange>): LocalDateRange | undefined {
  return range.from && range.to
    ? {
        start: toBusinessDateTime(range.from, DATETIME_PICKER_FORMAT),
        end: toBusinessDateTime(range.to, DATETIME_PICKER_FORMAT),
      }
    : undefined
}
