import { dayjs } from '@panova/framework/lib/dayjs'

/** 平台概览卡片的指标键 */
export type PlatformMetricKey = 'tenantTotal' | 'activeTenants' | 'platformUsers' | 'apiCallsToday'

/** 平台概览卡片的一项示例指标 */
export interface PlatformMetric {
  /** 指标键，同时用作文案键 */
  key: PlatformMetricKey
  /** 展示值 */
  value: string
  /** 与上月相比的变化 */
  change: string
}

/** 租户订阅套餐 */
export type TenantPlan = 'FREE' | 'STANDARD' | 'PROFESSIONAL' | 'ENTERPRISE'

/** 某月新增和流失的租户数 */
export interface TenantGrowthPoint {
  /** 年月，格式 YYYY-MM */
  month: string
  /** 新增租户 */
  joined: number
  /** 流失租户 */
  churned: number
}

/** 某套餐下的租户数；以套餐名重复存一份数量，悬浮提示按配置键取值 */
export type PlanSharePoint = { plan: TenantPlan, tenants: number } & Partial<Record<TenantPlan, number>>

/** 某日查询类与写入类接口的调用次数 */
export interface ApiTrafficPoint {
  /** 日期，格式 MM-DD */
  date: string
  /** 查询类调用 */
  reads: number
  /** 写入类调用 */
  writes: number
}

/** 平台概览示例指标，接入统计接口前用于展示布局 */
export const PLATFORM_METRICS: PlatformMetric[] = [
  { key: 'tenantTotal', value: '1,284', change: '+4.8%' },
  { key: 'activeTenants', value: '936', change: '+2.1%' },
  { key: 'platformUsers', value: '28,417', change: '+6.3%' },
  { key: 'apiCallsToday', value: '1.92M', change: '+12.5%' },
]

/** 套餐配色取主题图表色板 */
export const PLAN_COLORS: Record<TenantPlan, string> = {
  FREE: 'var(--chart-4)',
  STANDARD: 'var(--chart-3)',
  PROFESSIONAL: 'var(--chart-2)',
  ENTERPRISE: 'var(--chart-1)',
}

/** 最近 12 个月的新增租户示例 */
const JOINED_TENANTS = [
  18,
  22,
  19,
  27,
  31,
  29,
  35,
  38,
  34,
  42,
  47,
  51,
]

/** 最近 12 个月的流失租户示例 */
const CHURNED_TENANTS = [3, 4, 2, 5, 4, 6, 3, 5, 4, 6, 5, 4]

/** 最近 14 天的查询类调用示例（万次） */
const READ_CALLS = [
  102,
  109,
  106,
  118,
  124,
  91,
  84,
  121,
  128,
  131,
  129,
  137,
  101,
  95,
]

/** 最近 14 天的写入类调用示例（万次） */
const WRITE_CALLS = [
  41,
  44,
  43,
  47,
  49,
  36,
  33,
  49,
  52,
  53,
  51,
  55,
  40,
  38,
]

/** 以当前月份为终点生成最近 12 个月的租户增长示例 */
export function mockTenantGrowth(): TenantGrowthPoint[] {
  // 本月第一天，避免月底日期向前推算时跳月
  const thisMonth = dayjs().startOf('month')

  return JOINED_TENANTS.map((joined, index) => ({
    month: thisMonth.subtract(JOINED_TENANTS.length - 1 - index, 'month').format('YYYY-MM'),
    joined,
    churned: CHURNED_TENANTS[index] ?? 0,
  }))
}

/** 各套餐的租户分布示例 */
export function mockPlanShare(): PlanSharePoint[] {
  const counts: [TenantPlan, number][] = [
    ['ENTERPRISE', 86],
    ['PROFESSIONAL', 241],
    ['STANDARD', 412],
    ['FREE', 545],
  ]

  return counts.map(([plan, tenants]) => ({ plan, tenants, [plan]: tenants }))
}

/** 以今天为终点生成最近 14 天的接口调用示例，单位为次 */
export function mockApiTraffic(): ApiTrafficPoint[] {
  const today = dayjs()

  return READ_CALLS.map((reads, index) => ({
    date: today.subtract(READ_CALLS.length - 1 - index, 'day').format('MM-DD'),
    reads: reads * 10_000,
    writes: (WRITE_CALLS[index] ?? 0) * 10_000,
  }))
}
