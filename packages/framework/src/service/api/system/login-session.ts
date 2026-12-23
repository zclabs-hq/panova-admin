import type { FetchRequestContext, PageResult } from '@panova/framework/service/types'
import type { LoginSessionPageParams, LoginSessionResult } from './login-session.types'
import { http } from '@panova/framework/service/request'

/**
 * 管理员分页查看登录会话
 *
 * @param data 分页、筛选和排序条件
 * @param context 请求上下文，可用取消信号（signal）终止过期请求
 * @returns 登录会话分页结果
 */
export function fetchLoginSessionPage(data: LoginSessionPageParams, context?: FetchRequestContext) {
  return http.post<PageResult<LoginSessionResult>>('/sys/login-session/page', data, { signal: context?.signal })
}

/**
 * 管理员撤销指定登录会话
 *
 * @param id 要撤销的登录会话 ID
 * @returns 登录会话撤销结果
 */
export function fetchLoginSessionRevoke(id: string) {
  return http.post<null>(`/sys/login-session/${id}/revoke`)
}

/**
 * 查看我的登录设备
 *
 * @returns 当前用户的登录会话列表
 */
export function fetchMyLoginSessions() {
  return http.get<LoginSessionResult[]>('/sys/login-session/me')
}

/**
 * 当前用户退出指定登录设备
 *
 * @param id 要撤销的登录会话 ID
 * @returns 登录设备退出结果
 */
export function fetchMyLoginSessionRevoke(id: string) {
  return http.post<null>(`/sys/login-session/me/${id}/revoke`)
}

/**
 * 保留当前会话，撤销该用户在各工作区的其他活跃会话
 *
 * @returns 实际撤销的会话数
 */
export function fetchMyLoginSessionRevokeOthers() {
  return http.post<number>('/sys/login-session/me/revoke-others')
}
