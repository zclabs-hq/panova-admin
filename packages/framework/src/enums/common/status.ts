import type { CommonStatus } from '../generated'
import { COMMON_STATUS } from '../generated'

/**
 * 判断 0/1 值是否为 1，启停状态和 visible、builtin、primaryFlag 这类开关字段都用它
 *
 * @param status 后端返回的 0/1 值，空值按 0 处理
 * @returns 是否为 1
 */
export function isEnabled(status: Nullish<CommonStatus>): boolean {
  return status === COMMON_STATUS.ENABLED
}

/**
 * 把布尔值转成启停状态：true → 启用，false → 禁用
 *
 * @param enabled 页面上的布尔开关值
 * @returns 后端使用的启用或禁用状态码
 */
export function toCommonStatus(enabled: boolean): CommonStatus {
  return enabled ? COMMON_STATUS.ENABLED : COMMON_STATUS.DISABLED
}

/**
 * 翻转启停状态
 *
 * @param status 当前启停状态
 * @returns 与当前值相反的启停状态
 */
export function toggleStatus(status: CommonStatus): CommonStatus {
  return status === COMMON_STATUS.ENABLED
    ? COMMON_STATUS.DISABLED
    : COMMON_STATUS.ENABLED
}
