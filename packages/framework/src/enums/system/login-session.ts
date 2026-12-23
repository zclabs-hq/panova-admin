import type { LoginSessionStatus } from '../generated'
import { LOGIN_SESSION_STATUS } from '../generated'

/**
 * 判断登录会话是否还在生效
 *
 * @param status 接口返回的会话状态，空值按非活跃处理
 * @returns 当前会话是否为活跃状态
 */
export function isLoginSessionActive(status: Nullish<LoginSessionStatus>): boolean {
  return status === LOGIN_SESSION_STATUS.ACTIVE
}
