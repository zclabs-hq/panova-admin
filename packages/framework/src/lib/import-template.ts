/** 导入模板未提供表头行数时使用第 1 行 */
export const DEFAULT_HEAD_ROW_NUMBER = 1

/**
 * 读取导入模板的表头行数；后端可能用空字符串表示空值
 *
 * @param value 接口返回的表头行数
 * @returns 数字原样返回，其余值使用默认行数
 */
export function getImportHeadRowNumber(value: unknown): number {
  return typeof value === 'number'
    ? value
    : DEFAULT_HEAD_ROW_NUMBER
}
