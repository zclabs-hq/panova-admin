import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { DateValue } from 'reka-ui/date'
import { parseDate } from '@internationalized/date'
import { toBusinessDateTime } from '@panova/framework/lib/dayjs'

/** 从日期时间文本拆出的小时和分钟，均为两位文本 */
export interface CalendarTimeParts {
  hour: string
  minute: string
}

/** 范围日历的起止日期，选完起点、尚未选终点时 end 为空 */
export interface CalendarDateRange {
  start: DateValue | undefined
  end: DateValue | undefined
}

/**
 * 从日期或日期时间文本中读取日历日期，非法输入按未选择处理
 * @param value 选择器传入的日期或日期时间文本
 */
export function parseCalendarDate(value?: Nullish<string>): DateValue | undefined {
  const datePart = toPickerDateTime(value).trim().split(/[ T]/)[0]

  if (!datePart)
    return undefined

  try {
    return parseDate(datePart)
  }
  catch {
    return undefined
  }
}

/**
 * 将日历日期格式化为 YYYY-MM-DD
 * @param value 已选中的日历日期
 */
export function formatCalendarDate(value: DateValue): string {
  return [value.year, value.month, value.day]
    .map((part, index) => String(part).padStart(index === 0
      ? 4
      : 2, '0'))
    .join('-')
}

/**
 * 把时或分补成两位文本，超出范围或不是整数时取 00
 * @param value 用户输入的时或分文本
 * @param max 当前时间单位允许的最大值
 */
function normalizeTimePart(value: string, max: number): string {
  const parsed = Number(value)

  return Number.isInteger(parsed) && parsed >= 0 && parsed <= max
    ? String(parsed).padStart(2, '0')
    : '00'
}

/** 日期时间区间的默认起点，覆盖选中日的开始 */
export const DEFAULT_RANGE_START_TIME: Readonly<CalendarTimeParts> = Object.freeze({
  hour: '00',
  minute: '00',
})

/** 日期时间区间的默认终点，覆盖选中日的最后一分钟 */
export const DEFAULT_RANGE_END_TIME: Readonly<CalendarTimeParts> = Object.freeze({
  hour: '23',
  minute: '59',
})

/**
 * 把带时区的时间点换算成业务时区下的选择器文本，选择器自己的本地文本原样返回
 * @param value 带时区的时间点或选择器的本地文本
 */
function toPickerDateTime(value?: Nullish<string>): string {
  if (!value)
    return ''
  return /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value)
    ? toBusinessDateTime(value)
    : value
}

/**
 * 从日期时间文本读取时分，缺失或非法部分回退到 00
 * @param value 日期或日期时间文本
 */
export function parseTimeParts(value?: Nullish<string>): CalendarTimeParts {
  const timePart = toPickerDateTime(value).trim().split(/[ T]/)[1] ?? ''

  const [hour = '00', minute = '00'] = timePart.split(':')

  return {
    hour: normalizeTimePart(hour, 23),
    minute: normalizeTimePart(minute, 59),
  }
}

/**
 * 生成 00 起、补齐两位的时分选项
 * @param count 选项个数，取值从 0 到 count - 1
 */
function createTimeOptions(count: number): SelectOption[] {
  return Array.from({ length: count }, (_, index) => {
    const value = String(index).padStart(2, '0')

    return { label: value, value }
  })
}

/** 小时下拉提供 00 到 23 */
export const HOUR_OPTIONS = createTimeOptions(24)

/** 分钟下拉提供 00 到 59 */
export const MINUTE_OPTIONS = createTimeOptions(60)

/** 固定时分选项行高，并限制长列表的滚动高度 */
export const TIME_SELECT_LIST = {
  contentClass: 'min-w-40',
  groupClass: 'max-h-[min(18rem,var(--reka-combobox-content-available-height,18rem))] overscroll-contain',
  itemClass: 'min-h-control shrink-0',
}
