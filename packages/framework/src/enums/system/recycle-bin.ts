import type { RecycleBinStatus } from '../generated'
import { RECYCLE_BIN_STATUS } from '../generated'

/**
 * 判断回收站记录是否处于可恢复状态
 *
 * @param status 回收站记录状态码
 * @returns 状态为可恢复时返回 true
 */
export function isRecycleBinRecyclable(status: Nullable<RecycleBinStatus | number>): boolean {
  return status === RECYCLE_BIN_STATUS.RECYCLABLE
}
