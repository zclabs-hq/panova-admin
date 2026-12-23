import { dayjs } from '@panova/framework/lib/dayjs'

/** 某月收入 */
export interface RevenuePoint {
  /** 年月，格式 YYYY-MM */
  month: string
  /** 收入（元） */
  revenue: number
}

/** 某日访客与下单数 */
export interface TrafficPoint {
  /** 日期，格式 MM-DD */
  date: string
  /** 访客数 */
  visitors: number
  /** 下单数 */
  orders: number
}

/** 最近 12 个月的收入示例（千元） */
const MONTHLY_REVENUE = [
  182,
  205,
  196,
  231,
  248,
  239,
  276,
  301,
  288,
  334,
  362,
  452,
]

/** 以当前月份为终点生成最近 12 个月的收入示例 */
export function mockRevenue(): RevenuePoint[] {
  // 本月第一天，避免月底日期向前推算时跳月
  const thisMonth = dayjs().startOf('month')

  return MONTHLY_REVENUE.map((revenue, index) => ({
    month: thisMonth.subtract(MONTHLY_REVENUE.length - 1 - index, 'month').format('YYYY-MM'),
    revenue: revenue * 1_000,
  }))
}

/** 以今天为终点生成最近 30 天的访客与下单示例，按周末回落、整体缓升的形态取值 */
export function mockTraffic(): TrafficPoint[] {
  const today = dayjs()

  return Array.from({ length: 30 }, (_, index) => {
    const day = today.subtract(29 - index, 'day')

    const weekendFactor = day.day() === 0 || day.day() === 6
      ? 0.7
      : 1

    // 平滑波动，避免示例曲线过于整齐
    const wave = Math.sin(index / 3) * 120

    const visitors = Math.round((1800 + index * 22 + wave) * weekendFactor)

    return {
      date: day.format('MM-DD'),
      visitors,
      orders: Math.round(visitors * (0.12 + (index % 5) * 0.006)),
    }
  })
}

/**
 * 金额压缩成带 K / M 的短文本，供纵轴刻度使用
 * @param value 金额（元）
 */
export function formatMoneyTick(value: number) {
  if (value >= 1_000_000)
    return `¥${Number((value / 1_000_000).toFixed(1))}M`
  if (value >= 1_000)
    return `¥${Number((value / 1_000).toFixed(0))}K`
  return `¥${value}`
}
