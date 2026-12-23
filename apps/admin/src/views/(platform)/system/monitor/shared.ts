import type {
  MonitorInstanceResult,
  MonitorMetric,
  MonitorTrendPointResult,
  MonitorTrendRange,
} from '@panova/framework/service/api'
import type { Tone } from '@panova/ui/lib/tone'
import { formatFileSize } from '@panova/utils/file'
import { toNullableNumber } from '@panova/utils/value'
import { sortBy } from 'es-toolkit'

/** 监控项的严重程度 */
export type MonitorSeverity = 'ok' | 'warn' | 'bad'

/** 环形图的圆环颜色，normal 用图表色，其余取主题色调 */
export type MonitorRingTone = 'normal' | Extract<Tone, 'destructive' | 'muted'>

/** 趋势图的一个采样点，差值类指标在首次采样或实例重启后为空 */
export interface MonitorTrendPoint {
  capturedAt: number
  cpu: number | null
  heap: number | null
  requestRate: number | null
  avgTimeMs: number | null
}

/** 单张趋势图上的一个点 */
export interface MonitorTrendTilePoint {
  time: string
  value: number | null
}

/** 计算差值用的一次采样 */
export interface MonitorRequestSample {
  count: number
  totalTimeMs: number
  capturedAt: number
}

/** 可选的刷新间隔，单位秒 */
export const MONITOR_POLL_SECONDS: readonly number[] = Object.freeze([5, 10, 20, 30, 60])

/** 默认的刷新间隔，单位秒 */
export const MONITOR_DEFAULT_POLL_SECONDS = 10

/** 打开页面后补查一次的延迟：其他实例收到通知后写入快照需要片刻，补查后不用等满一轮 */
export const MONITOR_FOLLOW_UP_DELAY = 2_000

/** 每个实例最多保留的实时轮询趋势点数量，用于衔接后台历史采样刷新间隔 */
export const MONITOR_TREND_CAPACITY = 180

/** 可选的历史趋势时间窗口 */
export const MONITOR_TREND_RANGES: readonly MonitorTrendRange[] = Object.freeze(['1h', '6h', '24h'])

/** 默认的历史趋势时间窗口 */
export const MONITOR_DEFAULT_TREND_RANGE: MonitorTrendRange = '1h'

/** 各时间窗口对应的毫秒跨度 */
const TREND_RANGE_WINDOW_MS: Readonly<Record<MonitorTrendRange, number>> = Object.freeze({
  '1h': 3_600_000,
  '6h': 21_600_000,
  '24h': 86_400_000,
})

/** 实时采样点与 Redis 历史采样点合并去重的最小间隔，避免 1 秒内出现重叠点 */
const TREND_MERGE_MIN_GAP_MS = 1_000

/** 实例数不超过该值时实例栏用带资源条的卡片，超过后改用紧凑列表 */
export const MONITOR_RAIL_RICH_LIMIT = 4

/** 实例数超过该值时实例栏显示搜索和筛选 */
export const MONITOR_RAIL_SEARCH_THRESHOLD = 6

/** 指标缺失时的占位文字 */
export const MONITOR_MISSING_METRIC = '-'

/** 实例排序用的严重程度权重 */
const SEVERITY_RANK: Readonly<Record<MonitorSeverity, number>> = Object.freeze({
  bad: 0,
  warn: 1,
  ok: 2,
})

/** 使用率达到该百分比时按告警显示 */
const USAGE_WARNING_PERCENT = 80

/** 使用率达到该百分比时按危险显示 */
const USAGE_DANGER_PERCENT = 90

/**
 * 将字符串形式的计数转为数字，空字符串表示缺失
 * @param value 接口返回的指标
 */
export function toMetric(value: MonitorMetric): number | null {
  const metric = toNullableNumber(value ?? '')

  return typeof value === 'string' && !Number.isSafeInteger(metric)
    ? null
    : metric
}

/**
 * 计算使用百分比
 * @param used 已用量
 * @param total 总量
 */
export function calculateUsagePercent(used: MonitorMetric, total: MonitorMetric): number | null {
  const usedValue = toMetric(used)

  const totalValue = toMetric(total)

  if (usedValue === null || !totalValue)
    return null

  return Math.min(100, usedValue / totalValue * 100)
}

/**
 * 按使用率选择文字颜色
 * @param percent 使用百分比，缺失时不着色
 */
export function getUsageToneClass(percent: number | null): string {
  if (percent === null || percent < USAGE_WARNING_PERCENT)
    return ''

  return percent < USAGE_DANGER_PERCENT
    ? 'text-warning'
    : 'text-destructive'
}

/**
 * 按使用率判断严重程度
 * @param percent 使用百分比，缺失时按正常处理
 */
export function getUsageSeverity(percent: number | null): MonitorSeverity {
  if (percent === null || percent < USAGE_WARNING_PERCENT)
    return 'ok'

  return percent < USAGE_DANGER_PERCENT
    ? 'warn'
    : 'bad'
}

/**
 * 按使用率选择进度条颜色
 * @param percent 使用百分比，缺失时按正常显示
 */
export function getUsageBarClass(percent: number | null): string {
  if (percent === null || percent < USAGE_WARNING_PERCENT)
    return 'bg-chart-1'

  return percent < USAGE_DANGER_PERCENT
    ? 'bg-warning'
    : 'bg-destructive'
}

/**
 * 把 0 到 1 的比例换成百分比
 * @param ratio 接口返回的比例
 */
export function ratioToPercent(ratio: MonitorMetric): number | null {
  const value = toMetric(ratio)

  return value === null
    ? null
    : value * 100
}

/**
 * 实例的系统 CPU 使用百分比
 * @param instance 实例快照
 */
export function getCpuPercent(instance: MonitorInstanceResult): number | null {
  return ratioToPercent(instance.cpu.systemUsage)
}

/**
 * 实例的堆内存使用百分比
 * @param instance 实例快照
 */
export function getHeapPercent(instance: MonitorInstanceResult): number | null {
  return calculateUsagePercent(instance.memory.heapUsed, instance.memory.heapMax)
}

/**
 * 判断实例的严重程度：组件异常算异常，CPU 或堆内存偏高算告警
 * @param instance 实例快照
 */
export function getInstanceSeverity(instance: MonitorInstanceResult): MonitorSeverity {
  if (instance.health.status === 'DOWN' || instance.health.status === 'OUT_OF_SERVICE')
    return 'bad'

  const peak = Math.max(getCpuPercent(instance) ?? 0, getHeapPercent(instance) ?? 0)

  return peak < USAGE_WARNING_PERCENT
    ? 'ok'
    : 'warn'
}

/**
 * 异常实例排在前面，同级按实例标识排序，轮询时顺序稳定
 * @param instances 实例快照
 */
export function sortInstancesBySeverity(instances: MonitorInstanceResult[]): MonitorInstanceResult[] {
  return sortBy(instances, [
    instance => SEVERITY_RANK[getInstanceSeverity(instance)],
    instance => instance.instanceId,
  ])
}

/**
 * 用相邻两次采样的差值计算每秒请求数和平均耗时，实例重启后累计值变小时没有差值
 * @param previous 上一次采样
 * @param count 本次累计请求数
 * @param totalTimeMs 本次累计耗时
 * @param capturedAt 本次采集时间戳
 */
export function measureRequests(
  previous: MonitorRequestSample | undefined,
  count: number | null,
  totalTimeMs: number | null,
  capturedAt: number,
): Pick<MonitorTrendPoint, 'requestRate' | 'avgTimeMs'> {
  if (!previous || count === null || totalTimeMs === null || count < previous.count)
    return { requestRate: null, avgTimeMs: null }

  const requests = count - previous.count

  return {
    requestRate: requests / ((capturedAt - previous.capturedAt) / 1000),
    avgTimeMs: requests > 0
      ? (totalTimeMs - previous.totalTimeMs) / requests
      : null,
  }
}

/**
 * 取图表纵轴上限，按 1、2、5 进位，曲线不贴顶
 * @param values 图表数值
 */
export function getTrendCeiling(values: (number | null)[]): number {
  const peak = Math.max(0, ...values.map(value => value ?? 0))

  if (peak === 0)
    return 1

  const magnitude = 10 ** Math.floor(Math.log10(peak))

  // 留出的顶部余量
  const target = peak * 1.1

  return ([1, 2, 5, 10, 20].find(step => step * magnitude >= target) ?? 20) * magnitude
}

/**
 * 把接口标识拆成请求方法和路径
 * @param route 接口标识，如 POST /sys/user/page
 */
export function splitRoute(route: string): { method: string, path: string } {
  const matched = /^(\S+)\s+(\S.*)$/.exec(route)

  return matched
    ? { method: matched[1], path: matched[2] }
    : { method: '', path: route }
}

/**
 * 汇总多个指标，缺失的按 0 计
 * @param values 接口返回的指标
 */
export function sumMetrics(values: MonitorMetric[]): number {
  return values.reduce<number>((total, value) => total + (toMetric(value) ?? 0), 0)
}

/**
 * 速率保留一位小数
 * @param rate 速率，缺失时显示占位
 */
export function formatRate(rate: number | null): string {
  return rate === null
    ? MONITOR_MISSING_METRIC
    : rate.toFixed(1)
}

/**
 * 百分比保留一位小数
 * @param percent 百分比，0 到 100
 */
export function formatPercent(percent: number | null): string {
  return percent === null
    ? MONITOR_MISSING_METRIC
    : `${percent.toFixed(1)}%`
}

/**
 * 把 0 到 1 的比例显示为百分比
 * @param ratio 接口返回的比例
 */
export function formatRatio(ratio: MonitorMetric): string {
  const value = toMetric(ratio)

  return formatPercent(value === null
    ? null
    : value * 100)
}

/**
 * 字节数按 1024 进位显示
 * @param bytes 接口返回的字节数
 */
export function formatBytes(bytes: MonitorMetric): string {
  const value = toMetric(bytes)

  return value === null
    ? MONITOR_MISSING_METRIC
    : formatFileSize(value)
}

/**
 * 计数按千分位显示
 * @param count 接口返回的计数
 */
export function formatCount(count: MonitorMetric): string {
  const value = toMetric(count)

  return value === null
    ? MONITOR_MISSING_METRIC
    : Math.round(value).toLocaleString()
}

/**
 * 小数指标保留两位
 * @param value 接口返回的指标
 */
export function formatDecimal(value: MonitorMetric): string {
  const metric = toMetric(value)

  return metric === null
    ? MONITOR_MISSING_METRIC
    : metric.toFixed(2)
}

/**
 * 把后端历史趋势采样点转换成图表使用的趋势点结构
 * @param point 后端返回的历史采样点
 */
export function toTrendPoint(point: MonitorTrendPointResult): MonitorTrendPoint {
  return {
    capturedAt: point.capturedAt,
    cpu: toMetric(point.systemCpuPercent),
    heap: toMetric(point.heapUsagePercent),
    requestRate: toMetric(point.requestRate),
    avgTimeMs: toMetric(point.avgTimeMs),
  }
}

/**
 * 合并 Redis 历史趋势与页面实时轮询趋势，保留所选时间窗口内按时间升序排列的点
 * @param history 后端返回的历史趋势点
 * @param live 页面实时轮询积累的趋势点
 * @param range 当前选择的时间窗口
 */
export function mergeTrendPoints(
  history: MonitorTrendPoint[],
  live: MonitorTrendPoint[],
  range: MonitorTrendRange,
): MonitorTrendPoint[] {
  // 1. 历史数据与实时采样可能重叠，只补入晚于历史末尾的实时点
  const latestHistoryAt = history.at(-1)?.capturedAt

  const appendedLive = latestHistoryAt === undefined
    ? live
    : live.filter(point => point.capturedAt > latestHistoryAt + TREND_MERGE_MIN_GAP_MS)

  const combined = appendedLive.length > 0
    ? [
        ...history,
        ...appendedLive,
      ]
    : history

  // 2. 按当前选择的时间窗口截断最早的数据点
  const latestAt = combined.at(-1)?.capturedAt ?? 0

  const cutoff = latestAt - TREND_RANGE_WINDOW_MS[range]

  return combined.filter(point => point.capturedAt >= cutoff)
}

/**
 * 把运行秒数拆成天、时、分
 * @param seconds 已运行秒数
 */
export function splitUptime(seconds: number) {
  return {
    days: Math.floor(seconds / 86_400),
    hours: Math.floor(seconds % 86_400 / 3_600),
    minutes: Math.floor(seconds % 3_600 / 60),
  }
}
