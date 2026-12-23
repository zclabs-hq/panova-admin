import type { FetchRequestContext, PageResult } from '@panova/framework/service/types'
import type {
  MyInvitationSearchParams,
  TenantInvitationCreateParams,
  TenantInvitationResult,
  TenantInvitationSearchParams,
} from './tenant-invitation.types'
import { http } from '@panova/framework/service/request'

/**
 * 按登录账号、已验证的手机号或邮箱提交加入租户的邀请请求
 * 仅符合条件的账号会收到邀请，提交超过限额时返回 HTTP 429
 *
 * @param data 查找方式及对应的登录标识
 * @returns 请求提交成功时为空
 */
export function fetchTenantInvitationCreate(data: TenantInvitationCreateParams) {
  return http.post<null>('/sys/tenant-invitation', data)
}

/**
 * 分页查询当前租户发出的邀请
 *
 * @param data 分页和状态筛选条件
 * @param context 请求上下文，`signal` 用于取消请求
 * @returns 租户邀请分页结果
 */
export function fetchTenantInvitationPage(data: TenantInvitationSearchParams, context?: FetchRequestContext) {
  return http.post<PageResult<TenantInvitationResult>>('/sys/tenant-invitation/page', data, { signal: context?.signal })
}

/**
 * 撤销一条尚未处理的邀请
 *
 * @param id 邀请 ID
 * @returns 空结果
 */
export function fetchTenantInvitationCancel(id: string) {
  return http.delete<null>(`/sys/tenant-invitation/${id}`)
}

/**
 * 分页查询当前登录用户收到的邀请，待处理的排在前面
 *
 * @param data 分页参数
 * @param context 请求上下文，可用取消信号（signal）终止过期请求
 * @returns 我的邀请分页结果
 */
export function fetchMyInvitationPage(data: MyInvitationSearchParams, context?: FetchRequestContext) {
  return http.post<PageResult<TenantInvitationResult>>('/sys/tenant-invitation/me/page', data, { signal: context?.signal })
}

/**
 * 查询当前用户收到的全部未过期待处理邀请数，不受列表分页影响
 *
 * @param context 请求上下文，`signal` 用于取消请求
 * @returns 当前用户的待处理邀请数
 */
export function fetchMyInvitationPendingCount(context?: FetchRequestContext) {
  return http.get<string>('/sys/tenant-invitation/me/pending-count', undefined, { signal: context?.signal }).then(Number)
}

/**
 * 接受一条发给自己的邀请，同意后建立租户成员关系
 *
 * @param id 邀请 ID
 * @returns 空结果
 */
export function fetchMyInvitationAccept(id: string) {
  return http.post<null>(`/sys/tenant-invitation/${id}/accept`)
}

/**
 * 拒绝本人收到的租户邀请
 *
 * @param id 邀请 ID
 * @returns 空结果
 */
export function fetchMyInvitationReject(id: string) {
  return http.post<null>(`/sys/tenant-invitation/${id}/reject`)
}
