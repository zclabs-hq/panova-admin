/**
 * 取出站内地址的路径部分，去掉查询参数和锚点
 * @param path 可能带查询或哈希的站内地址
 * @returns 不含查询参数和锚点的路径
 */
export function getPathname(path: string): string {
  return path.split(/[?#]/, 1)[0] ?? ''
}
