import type { CSSProperties } from 'vue'
import { usePreferredReducedMotion } from '@vueuse/core'
import { computed } from 'vue'

/** 工作台图表使用短动画，系统开启减少动态效果时直接显示数据 */
export function useDashboardChartDuration() {
  const motion = usePreferredReducedMotion()

  return computed(() => motion.value === 'reduce'
    ? 0
    : 400)
}

/** 环形图中心数值与副标题使用的主题 CSS 变量样式 */
export const DONUT_CENTER_LABEL_STYLE = Object.freeze({
  '--vis-donut-central-label-font-size': 'var(--text-2xl)',
  '--vis-donut-central-label-font-weight': 'var(--font-weight-bold)',
  '--vis-donut-central-label-text-color': 'var(--foreground)',
  '--vis-donut-central-sub-label-text-color': 'var(--muted-foreground)',
}) satisfies CSSProperties

/**
 * 按类目下标绘制的图表只在整数位置放刻度，数量较多时均匀抽取，首尾两端始终保留
 * @param count 类目数量
 * @param maxTicks 横轴最多展示的刻度数
 */
export function pickTickIndexes(count: number, maxTicks = 7) {
  if (count <= maxTicks)
    return Array.from({ length: count }, (_, index) => index)

  const step = (count - 1) / (maxTicks - 1)

  return [
    ...new Set(Array.from({ length: maxTicks }, (_, index) => Math.round(index * step))),
  ]
}

/**
 * 为非负计数生成整数刻度，最多四个，全部为零时保留 0 和 1
 * @param maxValue 图表中的最大计数
 */
export function countAxisTicks(maxValue: number): number[] {
  const ceiling = Math.max(1, maxValue)

  const step = Math.ceil(ceiling / 3)

  return Array.from({ length: Math.ceil(ceiling / step) + 1 }, (_, index) => index * step)
}

/**
 * 按数据下标取横坐标，图形和十字准线共用同一个取值器
 * 十字准线要显式传入 x/y：Unovis 容器首帧渲染前会先让十字准线隐藏重绘一次，
 * 只靠容器回填的取值器会在这一帧缺失并打印告警
 * VisCrosshair 的配置通过 attrs 原样传递，不会把 y-stacked 这类连字符属性名转成驼峰
 * @param _ 当前数据项
 * @param index 数据项下标
 */
export function indexAccessor(_: unknown, index: number) {
  return index
}

/**
 * 按数据下标生成坐标轴刻度格式化函数，越界或非数值刻度返回空串
 * @param items 读取当前图表数据列表的函数
 * @param selector 从单条数据中提取刻度文本的函数
 */
export function createTickFormatter<T>(
  items: () => readonly T[],
  selector: (item: T) => string,
): (tick: number | Date) => string {
  return (tick) => {
    const list = items()

    const item = typeof tick === 'number' && tick >= 0 && tick < list.length
      ? list[tick]
      : undefined

    return item !== undefined
      ? selector(item)
      : ''
  }
}

/**
 * 大数字压缩成带 K / M 的短文本，供纵轴刻度使用
 *
 * @param value 原始数值
 * @returns 压缩后的刻度文本
 */
export function formatCompact(value: number): string {
  if (value >= 1_000_000)
    return `${Number((value / 1_000_000).toFixed(1))}M`
  if (value >= 1_000)
    return `${Number((value / 1_000).toFixed(1))}K`
  return String(value)
}
