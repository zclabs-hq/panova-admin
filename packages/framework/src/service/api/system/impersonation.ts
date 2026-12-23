import type { FetchRequestContext, PageResult } from '@panova/framework/service/types'
import type {
  ImpersonationCurrentResult,
  ImpersonationPageParams,
  ImpersonationSessionResult,
  ImpersonationStartParams,
  ImpersonationTokenResult,
} from './impersonation.types'
import { http } from '@panova/framework/service/request'

// 代入身份的后端接口：开始、结束、查询记录和强制结束会话

/**
 * 平台管理员代入租户用户身份，并获取短期登录凭证
 *
 * @param data 目标租户、用户和本次代入原因
 * @returns 本次代入会话，以及切换身份要用的短期凭证
 */
export function fetchImpersonationStart(data: ImpersonationStartParams) {
  return http.post<ImpersonationTokenResult>('/platform/impersonate/start', data)
}

/**
 * 结束代入操作；请求时必须带上代入登录凭证
 *
 * @returns 结束代入操作的结果
 */
export function fetchImpersonationEnd() {
  return http.post<null>('/platform/impersonate/end')
}

/**
 * 查询当前进行中的代入会话
 * 只需要登录态，代入中的租户身份也可调用，刷新后用它恢复顶部提示条
 *
 * @returns 当前进行中的代入会话；非代入或代入已结束时为 `null`
 */
export function fetchImpersonationCurrent() {
  return http.get<Nullable<ImpersonationCurrentResult>>('/platform/impersonate/current')
}

/**
 * 平台后台分页查询代入审计记录
 * 仅平台身份可用，可按发起人、目标用户、租户或状态筛选
 *
 * @param data 分页、筛选和排序条件
 * @param context 请求上下文，可用取消信号（signal）终止过期请求
 * @returns 身份代入记录分页结果
 */
export function fetchImpersonationPage(data: ImpersonationPageParams, context?: FetchRequestContext) {
  return http.post<PageResult<ImpersonationSessionResult>>('/platform/impersonate/page', data, { signal: context?.signal })
}

/**
 * 平台管理员强制结束仍在进行中的代入会话
 *
 * @param id 要撤销的身份代入会话 ID
 * @returns 强制结束代入会话的结果
 */
export function fetchImpersonationRevoke(id: string) {
  return http.post<null>(`/platform/impersonate/${id}/revoke`)
}
