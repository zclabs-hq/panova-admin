/**
 * 固定短字段的宽度，仅由指定的长文本列吸收剩余空间
 * @param columns 可见列的标识和配置宽度
 * @param available 容器可用宽度
 * @param fillColumn 吸收剩余空间的长文本列
 */
export function distributeColumnWidths(columns: { id: string, size: number }[], available: number, fillColumn?: string) {
  const widths = Object.fromEntries(columns.map(column => [column.id, column.size]))

  const total = columns.reduce((sum, column) => sum + column.size, 0)

  if (fillColumn && fillColumn in widths) {
    widths[fillColumn] += Math.max(0, Math.floor((available - total) / 5) * 5)
  }
  return {
    widths,
    total: Object.values(widths).reduce((sum, size) => sum + size, 0),
  }
}

/**
 * 对用户拖动和恢复的宽度按刻度取整；不影响未启用刻度的表格
 * @param widths 用户调整后的各列宽度
 * @param step 列宽吸附刻度
 */
export function snapColumnWidths(widths: Record<string, number>, step: number) {
  if (step <= 1)
    return widths
  return Object.fromEntries(Object.entries(widths)
    .filter(([, size]) => Number.isFinite(size))
    .map(([id, size]) => [
      id,
      Math.max(step, Math.round(size / step) * step),
    ]))
}
