import type { BaseVO } from '@panova/framework/service/types'

/**
 * 提取行数据的乐观锁字段，作为更新、删除请求的入参
 * @param row 带 `id` 和 `version` 的行数据
 * @returns 只含 id 和 version 的入参对象
 */
export function withVersion<T extends Pick<BaseVO, 'id' | 'version'>>(
  row: T,
): { id: string, version: number } {
  return {
    id: row.id,
    version: row.version,
  }
}
