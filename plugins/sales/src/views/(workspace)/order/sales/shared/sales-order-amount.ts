// 销售订单金额的范围与精度规则，与数据库 NUMERIC(18,2) 一致：非负、最多 16 位整数、最多 2 位小数；表单校验和金额输入框上限都从这里取

/** 金额达到该值则整数部分超过 16 位（exclusive） */
const SALES_ORDER_AMOUNT_MAX = 1e16

/**
 * HTML number 输入可用的合理上限：可安全表示的 16 位整数，且小于 exclusive 上限
 * 不声称 JS 能精确表示数据库 NUMERIC(18,2) 最大小数边界
 */
export const SALES_ORDER_AMOUNT_INPUT_MAX = 9_000_000_000_000_000

/**
 * 细分金额校验失败原因，便于前端分文案提示
 *
 * @param value 表单数字
 * @returns 失败原因；合法时为 null
 */
export function salesOrderAmountIssue(value: number): 'negative' | 'precision' | null {
  if (!Number.isFinite(value) || value < 0) {
    return 'negative'
  }
  if (value >= SALES_ORDER_AMOUNT_MAX) {
    return 'precision'
  }

  // 用 toFixed(2) 按两位小数舍入，再转回数字；与原值的差超过下方浮点容差时，判为小数位数超限
  const rounded = Number(value.toFixed(2))

  if (Math.abs(rounded - value) > Number.EPSILON * Math.max(1, Math.abs(value))) {
    return 'precision'
  }
  return null
}
