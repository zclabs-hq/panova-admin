import { uniq } from 'es-toolkit'

/**
 * 只去重和排序，不删除以后接口可能新增的范围值
 *
 * @param domains 原始范围值，空值按空数组处理
 * @returns 去重并升序排列的范围值
 */
export function normalizeMenuDomains(domains: Nullish<number[]>): number[] {
  if (!domains) {
    return []
  }
  return uniq(domains.filter(domain => Number.isInteger(domain))).toSorted((a, b) => a - b)
}
