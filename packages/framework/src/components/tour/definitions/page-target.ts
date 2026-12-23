import { TOUR_ANCHOR, tourTarget } from '@panova/framework/constants/tour'

/**
 * 取当前页面内容区里可见的区域；缓存中的页面已移出文档，弹层里的元素不在内容区内，都不会命中
 *
 * @param anchor 目标定位点
 * @param inner 定位点里面的子元素选择器，如表头的可排序列
 * @returns 可见时返回选择器
 */
export function visiblePageTarget(anchor: string, inner?: string): string | undefined {
  const base = tourTarget(anchor, TOUR_ANCHOR.PAGE_CONTENT)

  const selector = inner
    ? `${base} ${inner}`
    : base

  return document.querySelector(selector)?.getClientRects().length
    ? selector
    : undefined
}
