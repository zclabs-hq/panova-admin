import { HOUR_MS, MINUTES_PER_DAY } from '@panova/framework/constants/timing'
import { FILTER_DEFAULT_VALUE_MODE } from '@panova/framework/enums'
import { getActiveTimeZone } from '@panova/framework/lib/time-zone'
import { t } from '@panova/framework/locales'
import { EMPTY_VALUE_PLACEHOLDER } from '@panova/utils/display'
import dayjs from 'dayjs'
import timezone from 'dayjs/plugin/timezone'
import utc from 'dayjs/plugin/utc'

dayjs.extend(utc)
dayjs.extend(timezone)

/** 已带 Z 或数字偏移的时间点；原样提交，保留微秒；偏移可以写到秒，例如 +08:05:43 */
const OFFSET_INSTANT = /(?:Z|[+-]\d{2}:\d{2}(?::\d{2})?)$/i

/** 选择器产出的本地时间，只认 T 分隔，并且至少到分钟 */
const LOCAL_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(\.\d+)?$/

/** 只有年月日的日期；展示和传输都不能再进时区换算 */
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/

/**
 * 判断文本是不是已经带时区的时间点
 *
 * @param value 原始时间文本
 * @returns 以 Z 或数字偏移结尾时返回 true
 */
export function hasExplicitOffset(value: string): boolean {
  return OFFSET_INSTANT.test(value.trim())
}

/**
 * 将本地时间转为含秒和时区偏移的 ISO 文本
 * 已有偏移或空格分隔的文本原样返回，夏令时不存在的时刻使用实际解析结果
 *
 * @param value 选择器文本或已有偏移的时间点
 * @returns 可交给 Instant 解析的文本；空文本返回空字符串，无法识别时返回原值
 */
export function toInstantString(value: string): string {
  const text = value.trim()

  if (!text)
    return ''
  if (hasExplicitOffset(text))
    return text

  const matched = LOCAL_DATE_TIME.exec(text)

  if (!matched)
    return text

  const zoned = dayjs.tz(text, getActiveTimeZone())

  if (!zoned.isValid())
    return text

  // 输入保留的小数秒，缺省时不增加精度
  const fraction = matched[1] ?? ''

  return `${zoned.format('YYYY-MM-DDTHH:mm:ss')}${fraction}${zoned.format('Z')}`
}

/**
 * 选择器文本转为接口时间点，未选择时不提交
 *
 * @param value 选择器文本，空文本表示未选择
 * @returns 带偏移的时间点，空文本返回 undefined
 */
export function toOptionalInstantString(value: string): string | undefined {
  const instant = toInstantString(value)

  return instant === ''
    ? undefined
    : instant
}

/**
 * 把时间解析到业务时区
 * 带 `Z` 或数字偏移的字符串先按原时间点理解，再转到业务时区；其余输入按业务时区的本地时间解析
 * @param value 待转换的时间输入，空值沿用调用方的空值约定
 */
export function parseBusinessInstant(value: string | number): dayjs.Dayjs {
  if (typeof value === 'string' && hasExplicitOffset(value)) {
    return dayjs(value).tz(getActiveTimeZone())
  }
  return dayjs.tz(value, getActiveTimeZone())
}

/**
 * 带偏移量的时间转换为业务时区的选择器值
 * @param value 需要格式化的日期时间输入
 * @param format 输出格式，默认精确到秒，精确到分钟的选择器传 `YYYY-MM-DDTHH:mm`
 */
export function toBusinessDateTime(value: string, format = 'YYYY-MM-DDTHH:mm:ss'): string {
  const date = dayjs(value)

  return date.isValid()
    ? date.tz(getActiveTimeZone()).format(format)
    : ''
}

/**
 * 仅转换日期时间字段，日期和相对日期配置保持原值
 * @param value 接口返回的瞬时时间或带偏移日期时间
 */
export function toInstantFilterValue(value: unknown): unknown {
  if (typeof value === 'string')
    return toInstantString(value)
  if (Array.isArray(value))
    return value.map(toInstantFilterValue)
  if (value != null && typeof value === 'object' && Reflect.get(value, 'mode') !== FILTER_DEFAULT_VALUE_MODE.RELATIVE_DAYS) {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [
      key,
      toInstantFilterValue(item),
    ]))
  }
  return value
}

/** 默认日期时间格式（含年月日时分秒） */
const DEFAULT_DATETIME_FORMAT = 'YYYY-MM-DD HH:mm:ss'

/** 默认日期格式（只到天） */
export const DEFAULT_DATE_FORMAT = 'YYYY-MM-DD'

/** 日期时间选择器的本地值格式，精确到分钟 */
export const DATETIME_PICKER_FORMAT = 'YYYY-MM-DDTHH:mm'

/** 精确到分钟的完整日期时间格式 */
const MINUTE_DATETIME_FORMAT = 'YYYY-MM-DD HH:mm'

/** 省略年份、精确到分钟的格式，用于今年内的时间 */
export const MONTH_DAY_MINUTE_FORMAT = 'MM-DD HH:mm'

/** 省略年份的日期格式，用于今年内的日期 */
export const MONTH_DAY_FORMAT = 'MM-DD'

/** 只显示时分的格式，用于今天内的时间 */
const HOUR_MINUTE_FORMAT = 'HH:mm'

/** 年份格式，用来判断是否同一年 */
const YEAR_FORMAT = 'YYYY'

/** 本地日期范围使用的值类型 */
export type LocalDateRangeKind = 'DATE' | 'DATETIME'

/** 不带时区的本地日期范围 */
export interface LocalDateRange {
  /** 起始日期或日期时间 */
  start: string
  /** 结束日期或日期时间 */
  end: string
}

/** 单个季度快捷项 */
export type LocalDateRangeQuarterPreset = 'quarter1' | 'quarter2' | 'quarter3' | 'quarter4'

/** 今年四个季度的快捷项，由选择器收成二级，避免和常用项平铺 */
export const LOCAL_DATE_RANGE_QUARTER_PRESETS: readonly LocalDateRangeQuarterPreset[] = [
  'quarter1',
  'quarter2',
  'quarter3',
  'quarter4',
]

/** 日期范围选择器侧栏使用的快捷项 */
export type LocalDateRangePreset
  = | 'today'
    | 'yesterday'
    | 'thisWeek'
    | 'lastWeek'
    | 'last7Days'
    | 'last14Days'
    | 'last30Days'
    | 'last90Days'
    | 'thisMonth'
    | 'lastMonth'
    | 'thisQuarter'
    | 'lastQuarter'
    | 'thisYear'
    | 'lastYear'
    | LocalDateRangeQuarterPreset

/**
 * 按公历天数平移日期；用 UTC 日期计算，避免 dayjs 在夏令时日把 add(1, 'day') 停在旧偏移上
 *
 * @param isoDate `YYYY-MM-DD`
 * @param days 正数向后，负数向前
 * @returns 平移后的公历日期
 */
function shiftIsoDate(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split('-').map(Number)

  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10)
}

/**
 * 取某个月的 1 日；monthDelta 为 0 表示该日期所在月
 *
 * @param isoDate 参考日期
 * @param monthDelta 相对月数
 * @returns 目标月 1 日
 */
function monthStart(isoDate: string, monthDelta: number): string {
  const [year, month] = isoDate.split('-').map(Number)

  return new Date(Date.UTC(year, month - 1 + monthDelta, 1)).toISOString().slice(0, 10)
}

/**
 * 取某个月的最后一天；monthDelta 为 0 表示该日期所在月
 *
 * @param isoDate 参考日期
 * @param monthDelta 相对月数
 * @returns 目标月最后一天
 */
function monthEnd(isoDate: string, monthDelta: number): string {
  const [year, month] = isoDate.split('-').map(Number)

  return new Date(Date.UTC(year, month + monthDelta, 0)).toISOString().slice(0, 10)
}

/**
 * 把当前时刻转到生效时区，再取出公历日期；后续日期范围的起止时间都按这个日期和时区计算
 *
 * @param now 参考时刻
 * @returns `YYYY-MM-DD`
 */
function wallDate(now: dayjs.Dayjs): string {
  return now.tz(getActiveTimeZone()).format(DEFAULT_DATE_FORMAT)
}

/**
 * 把当前时刻转到生效时区，取出到分钟的本地时间
 *
 * @param now 参考时刻
 * @returns `YYYY-MM-DDTHH:mm`
 */
function wallMinute(now: dayjs.Dayjs): string {
  return now.tz(getActiveTimeZone()).format(DATETIME_PICKER_FORMAT)
}

/**
 * 日历范围的一端；日期只保留年月日；日期时间的起点是当地 00:00，完整日的终点仍是 23:59，不改成次日零点
 *
 * @param isoDate 公历日期
 * @param kind 日期或日期时间
 * @param endOfDay 日期时间是否取当天最后一分钟
 * @returns 选择器使用的文本
 */
function calendarPoint(isoDate: string, kind: LocalDateRangeKind, endOfDay: boolean): string {
  if (kind === 'DATE')
    return isoDate
  return endOfDay
    ? `${isoDate}T23:59`
    : `${isoDate}T00:00`
}

/**
 * 生成最近 N 天的本地日期范围
 * DATE 含今天，按公历日计算；DATETIME 先减绝对毫秒，再按目标时区生成当地文本，夏令时当天仍是 24 小时
 *
 * @param kind 日期或日期时间
 * @param days 天数，小于 1 时返回空
 * @param now 参考时刻，默认当前生效时区的现在
 * @returns 起止文本；天数不合法时返回 undefined
 */
export function createRecentLocalDateRange(
  kind: LocalDateRangeKind,
  days: number,
  now: dayjs.Dayjs = dayjs().tz(getActiveTimeZone()),
): LocalDateRange | undefined {
  if (!Number.isInteger(days) || days < 1) {
    return undefined
  }

  const zone = getActiveTimeZone()

  const zoned = now.tz(zone)

  if (kind === 'DATE') {
    const end = zoned.format(DEFAULT_DATE_FORMAT)

    return {
      start: shiftIsoDate(end, -(days - 1)),
      end,
    }
  }

  const endMs = zoned.valueOf()

  const startMs = endMs - days * 24 * HOUR_MS

  return {
    start: dayjs(startMs).tz(zone).format(DATETIME_PICKER_FORMAT),
    end: dayjs(endMs).tz(zone).format(DATETIME_PICKER_FORMAT),
  }
}

/**
 * 将包含首尾两天的本地日期范围 `YYYY-MM-DD` 按当前时区转换为半开区间 `[start 00:00:00, end+1d 00:00:00)`
 *
 * @param range 本地日期范围；未填全或格式非 `YYYY-MM-DD` 时返回 `undefined`
 * @returns 传给后端 `List<Instant>` 的半开区间
 */
export function toHalfOpenDateInstantRange(range?: Nullable<LocalDateRange>): [string, string] | undefined {
  const start = range?.start?.trim() ?? ''

  const end = range?.end?.trim() ?? ''

  if (!DATE_ONLY.test(start) || !DATE_ONLY.test(end)) {
    return undefined
  }

  return [
    toInstantString(`${start}T00:00:00`),
    toInstantString(`${shiftIsoDate(end, 1)}T00:00:00`),
  ]
}

/**
 * 计算本地日期范围包含的自然天数，起止两天都计入
 *
 * @param range 本地日期范围
 * @returns 跨越的自然天数（起止同一天返回 1）
 */
export function countLocalDateRangeDays(range: LocalDateRange): number {
  return dayjs.utc(range.end.slice(0, 10)).diff(dayjs.utc(range.start.slice(0, 10)), 'day') + 1
}

/**
 * 从季度快捷项读取 1–4；不是季度项时返回 undefined
 * @param preset 需要解析季度编号的快捷区间名称
 */
export function toQuarterNumber(preset: LocalDateRangePreset): 1 | 2 | 3 | 4 | undefined {
  if (preset === 'quarter1')
    return 1
  if (preset === 'quarter2')
    return 2
  if (preset === 'quarter3')
    return 3
  if (preset === 'quarter4')
    return 4
  return undefined
}

/**
 * 当前日历年已进入的季度；未开始的季度不能选
 * @param quarter 目标季度编号，范围为 1 到 4
 * @param now 判断当前季度的参考瞬间
 */
export function isQuarterReached(quarter: 1 | 2 | 3 | 4, now: dayjs.Dayjs = dayjs().tz(getActiveTimeZone())): boolean {
  const month = Number(wallDate(now).slice(5, 7))

  return quarter <= Math.floor((month - 1) / 3) + 1
}

/**
 * 按今年的某个季度生成本地日期范围
 * 当前季度只到现在；尚未开始的季度返回 undefined
 * @param kind 纯日期或瞬时时间区间类型
 * @param quarter 目标季度编号，范围为 1 到 4
 * @param now 计算季度区间的参考瞬间
 */
function createQuarterLocalDateRange(
  kind: LocalDateRangeKind,
  quarter: 1 | 2 | 3 | 4,
  now: dayjs.Dayjs = dayjs().tz(getActiveTimeZone()),
): LocalDateRange | undefined {
  if (!isQuarterReached(quarter, now)) {
    return undefined
  }

  const today = wallDate(now)

  const year = Number(today.slice(0, 4))

  const startMonth = String((quarter - 1) * 3 + 1).padStart(2, '0')

  const startDate = `${year}-${startMonth}-01`

  const currentQuarter = Math.floor((Number(today.slice(5, 7)) - 1) / 3) + 1

  const quarterEnd = monthEnd(`${year}-${String(quarter * 3).padStart(2, '0')}-01`, 0)

  const endDate = quarter === currentQuarter
    ? today
    : quarterEnd

  return {
    start: calendarPoint(startDate, kind, false),
    end: quarter === currentQuarter && kind === 'DATETIME'
      ? wallMinute(now)
      : calendarPoint(endDate, kind, true),
  }
}

/**
 * 按快捷项生成本地日期范围，周从周一开始，当前周期截至现在，上一周期取完整范围
 *
 * @param kind 纯日期或瞬时时间区间类型
 * @param preset 用户选择的快捷区间标识
 * @param now 计算快捷区间的参考瞬间
 */
export function createPresetLocalDateRange(
  kind: LocalDateRangeKind,
  preset: LocalDateRangePreset,
  now: dayjs.Dayjs = dayjs().tz(getActiveTimeZone()),
): LocalDateRange | undefined {
  const quarter = toQuarterNumber(preset)

  if (quarter != null) {
    return createQuarterLocalDateRange(kind, quarter, now)
  }

  const today = wallDate(now)

  const currentEnd = kind === 'DATETIME'
    ? wallMinute(now)
    : today

  if (preset === 'today') {
    return {
      start: calendarPoint(today, kind, false),
      end: currentEnd,
    }
  }
  if (preset === 'yesterday') {
    const day = shiftIsoDate(today, -1)

    return {
      start: calendarPoint(day, kind, false),
      end: calendarPoint(day, kind, true),
    }
  }
  if (preset === 'thisWeek' || preset === 'lastWeek') {
    const [year, month, day] = today.split('-').map(Number)

    const sinceMonday = (new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7

    const thisMonday = shiftIsoDate(today, -sinceMonday)

    const start = preset === 'thisWeek'
      ? thisMonday
      : shiftIsoDate(thisMonday, -7)

    const end = preset === 'thisWeek'
      ? currentEnd
      : calendarPoint(shiftIsoDate(thisMonday, -1), kind, true)

    return {
      start: calendarPoint(start, kind, false),
      end,
    }
  }
  if (preset === 'thisMonth') {
    return {
      start: calendarPoint(monthStart(today, 0), kind, false),
      end: currentEnd,
    }
  }
  if (preset === 'lastMonth') {
    return {
      start: calendarPoint(monthStart(today, -1), kind, false),
      end: calendarPoint(monthEnd(today, -1), kind, true),
    }
  }
  if (preset === 'thisYear') {
    const year = today.slice(0, 4)

    return {
      start: calendarPoint(`${year}-01-01`, kind, false),
      end: currentEnd,
    }
  }
  if (preset === 'lastYear') {
    const year = String(Number(today.slice(0, 4)) - 1)

    return {
      start: calendarPoint(`${year}-01-01`, kind, false),
      end: calendarPoint(`${year}-12-31`, kind, true),
    }
  }
  if (preset === 'thisQuarter' || preset === 'lastQuarter') {
    const month = Number(today.slice(5, 7))

    const currentQuarter = Math.floor((month - 1) / 3) + 1

    let year = Number(today.slice(0, 4))
    let target = preset === 'thisQuarter'
      ? currentQuarter
      : currentQuarter - 1
    if (target < 1) {
      target = 4
      year -= 1
    }

    const startDate = `${year}-${String((target - 1) * 3 + 1).padStart(2, '0')}-01`

    const endDate = monthEnd(`${year}-${String(target * 3).padStart(2, '0')}-01`, 0)

    return {
      start: calendarPoint(startDate, kind, false),
      end: preset === 'thisQuarter'
        ? currentEnd
        : calendarPoint(endDate, kind, true),
    }
  }
  if (preset === 'last7Days')
    return createRecentLocalDateRange(kind, 7, now)
  if (preset === 'last14Days')
    return createRecentLocalDateRange(kind, 14, now)
  if (preset === 'last30Days')
    return createRecentLocalDateRange(kind, 30, now)
  if (preset === 'last90Days')
    return createRecentLocalDateRange(kind, 90, now)
  return undefined
}

/**
 * 按当前用户时区格式化瞬时时间
 * @param date dayjs 支持的任意日期值，省略则取当前时间
 * @param format 输出格式模板，默认 `YYYY-MM-DD HH:mm:ss`
 * @returns 格式化后的日期时间字符串
 */
export function formatDateTime(date?: dayjs.ConfigType, format = DEFAULT_DATETIME_FORMAT): string {
  return dayjs(date).tz(getActiveTimeZone()).format(format)
}

/**
 * 格式化日期；纯 `YYYY-MM-DD` 按 UTC 日历输出，不经过浏览器本地午夜，避免本地时区跳过某一天
 *
 * @param date dayjs 支持的任意日期值，省略则取当前时间
 * @param format 输出格式模板，默认 `YYYY-MM-DD`
 * @returns 日期字符串
 */
export function formatDate(date?: dayjs.ConfigType, format = DEFAULT_DATE_FORMAT): string {
  if (typeof date === 'string' && DATE_ONLY.test(date.trim()))
    return dayjs.utc(date.trim()).format(format)
  return dayjs(date).tz(getActiveTimeZone()).format(format)
}

/**
 * 生成随界面语言切换的相对时间文案，使用 common.time.* 词条
 *
 * @param date dayjs 支持的任意日期值
 * @returns 跟随当前界面语言的相对时间文案；日期无效时返回统一占位符
 */
export function fromNow(date: dayjs.ConfigType): string {
  const target = dayjs(date)

  if (!target.isValid())
    return EMPTY_VALUE_PLACEHOLDER

  const now = dayjs()

  const isPast = target.isBefore(now) || target.isSame(now)

  const diffSeconds = Math.abs(now.diff(target, 'second'))

  // 换算阈值与 dayjs relativeTime 插件保持一致
  // 45 秒内显示“几秒”，之后按分、时、天、月、年逐级进位
  if (diffSeconds < 45) {
    return isPast
      ? t('common.time.secondsAgo')
      : t('common.time.secondsLater')
  }

  const diffMinutes = Math.round(diffSeconds / 60)

  if (diffMinutes < 60) {
    return isPast
      ? t('common.time.minutesAgo', diffMinutes)
      : t('common.time.minutesLater', diffMinutes)
  }

  const diffHours = Math.round(diffMinutes / 60)

  if (diffHours < 24) {
    return isPast
      ? t('common.time.hoursAgo', diffHours)
      : t('common.time.hoursLater', diffHours)
  }

  const diffDays = Math.round(diffHours / 24)

  if (diffDays < 30) {
    return isPast
      ? t('common.time.daysAgo', diffDays)
      : t('common.time.daysLater', diffDays)
  }

  const diffMonths = Math.round(diffDays / 30)

  if (diffMonths < 12) {
    return isPast
      ? t('common.time.monthsAgo', diffMonths)
      : t('common.time.monthsLater', diffMonths)
  }

  const diffYears = Math.round(diffMonths / 12)

  return isPast
    ? t('common.time.yearsAgo', diffYears)
    : t('common.time.yearsLater', diffYears)
}

/** 一小时的分钟数，用于把分钟时长拆成时、分展示 */
const MINUTES_PER_HOUR = 60

/**
 * 将分钟折算为最多两个相邻单位的近似时长，文案随界面语言切换
 *
 * @param minutes 分钟数，负数按 0 处理，小数四舍五入到整分钟
 * @returns 形如「1 天 1 时」「2 时」「30 分」的近似时长文案
 */
export function formatDurationFromMinutes(minutes: number): string {
  const total = Math.max(0, Math.round(minutes))

  const days = Math.floor(total / MINUTES_PER_DAY)

  const hours = Math.floor((total % MINUTES_PER_DAY) / MINUTES_PER_HOUR)

  const mins = total % MINUTES_PER_HOUR

  const parts: string[] = []

  if (days > 0) {
    // 天为主单位时只补到「时」，忽略更小的分钟，避免出现三段单位
    parts.push(t('common.duration.day', { n: days }))
    if (hours > 0)
      parts.push(t('common.duration.hour', { n: hours }))
  }
  else if (hours > 0) {
    parts.push(t('common.duration.hour', { n: hours }))
    if (mins > 0)
      parts.push(t('common.duration.minute', { n: mins }))
  }
  else {
    parts.push(t('common.duration.minute', { n: mins }))
  }
  return parts.join(' ')
}

/**
 * 表格、详情页的日期时间展示封装
 * @param value 后端返回的日期时间字符串，允许为空
 * @returns 格式化后的日期时间；空值（null / undefined / 空字符串）返回统一占位符 '-'
 */
export function formatDisplayDateTime(value?: Nullable<string>): string {
  if (value == null || value.length === 0) {
    return EMPTY_VALUE_PLACEHOLDER
  }
  return formatDateTime(value)
}

/**
 * 按当前时区判断两个时间是否在同一年
 * @param value 要显示的时间
 * @param now 用于比较的当前时间
 * @returns 同一年为 true
 */
function isSameYear(value: dayjs.ConfigType, now: dayjs.ConfigType): boolean {
  return formatDateTime(value, YEAR_FORMAT) === formatDateTime(now, YEAR_FORMAT)
}

/**
 * 列表里的紧凑时间：今天只显示时分，今年显示月日，更早显示年月日；完整时间由调用方放进悬停提示
 * @param value 后端返回的日期时间字符串，允许为空
 * @param now 用于比较的当前时间，默认取当前时刻
 * @returns 紧凑时间文案；空值返回统一占位符
 */
export function formatCompactDateTime(value?: Nullable<string>, now: Date = new Date()): string {
  if (value == null || value.length === 0) {
    return EMPTY_VALUE_PLACEHOLDER
  }
  if (formatDateTime(value, DEFAULT_DATE_FORMAT) === formatDateTime(now, DEFAULT_DATE_FORMAT)) {
    return formatDateTime(value, HOUR_MINUTE_FORMAT)
  }
  return formatDateTime(value, isSameYear(value, now)
    ? MONTH_DAY_FORMAT
    : DEFAULT_DATE_FORMAT)
}

/**
 * 表格里精确到分钟的短时间：今年显示月日时分，更早带上年份；完整时间由调用方放进悬停提示
 * @param value 后端返回的日期时间字符串，允许为空
 * @param now 用于比较的当前时间，默认取当前时刻
 * @returns 短时间文案，如 11-03 09:10；空值返回统一占位符
 */
export function formatShortDateTime(value?: Nullable<string>, now: Date = new Date()): string {
  if (value == null || value.length === 0) {
    return EMPTY_VALUE_PLACEHOLDER
  }
  return formatDateTime(value, isSameYear(value, now)
    ? MONTH_DAY_MINUTE_FORMAT
    : MINUTE_DATETIME_FORMAT)
}

/**
 * 精确到分钟的完整时间，总是带年份，用于审批详情这类需要写全时间的页面
 * @param value 后端返回的日期时间字符串，允许为空
 * @returns 形如 2026-11-02 09:42 的时间；空值返回统一占位符
 */
export function formatMinuteDateTime(value?: Nullable<string>): string {
  if (value == null || value.length === 0) {
    return EMPTY_VALUE_PLACEHOLDER
  }
  return formatDateTime(value, MINUTE_DATETIME_FORMAT)
}

export { dayjs }
