import type { CommonStatus } from '@panova/framework/enums'
import type { FetchRequestContext, PageResult } from '@panova/framework/service/types'
import type {
  TenantUserAddParams,
  TenantUserProfileResult,
  TenantUserResetPasswordParams,
  TenantUserSearchPageParams,
} from './tenant-user.types'
import { http } from '@panova/framework/service/request'

// 租户成员的后端接口：搜索、加入、移除、切换状态、重置密码

/**
 * 分页搜索租户成员，可按账号、昵称、姓名、手机号和状态筛选
 * 返回数据中的敏感信息已由后端隐藏
 *
 * @param data 分页、筛选和排序条件
 * @param context 请求上下文，可用取消信号（signal）终止过期请求
 * @returns 租户成员资料分页结果
 */
export function fetchTenantUserPage(data: TenantUserSearchPageParams, context?: FetchRequestContext) {
  return http.post<PageResult<TenantUserProfileResult>>('/sys/tenant-user/user-page', data, { signal: context?.signal })
}

/**
 * 加入租户成员：把已有账号加入租户，返回成员关系 id
 *
 * @param data 要加入的租户、用户和成员状态
 * @returns 新建成员关系的 ID
 */
export function fetchTenantUserAdd(data: TenantUserAddParams) {
  return http.post<string>('/sys/tenant-user', data)
}

/**
 * 重置租户成员密码：PUT /sys/tenant-user/{id}/password/reset；重置的是该账号的全局登录凭据
 *
 * @param params 新密码和版本号等重置参数
 * @returns 租户成员密码重置结果
 */
export function fetchTenantUserResetPassword(params: TenantUserResetPasswordParams) {
  return http.put(`/sys/tenant-user/${params.id}/password/reset`, {
    newPassword: params.newPassword,
  })
}

/**
 * 移除租户成员
 * 单条传 `[id]` 即可，与全站删除接口统一收 id 数组
 *
 * @param ids 要批量删除的租户成员 ID
 * @returns 租户成员移除结果
 */
export function fetchTenantUserRemove(ids: string[]) {
  return http.delete('/sys/tenant-user', { data: ids })
}

/**
 * 切换租户成员状态：PATCH /sys/tenant-user/{id}/status
 *
 * @param id 要保存的租户成员 ID
 * @param status 租户成员的新状态
 * @returns 租户成员状态更新结果
 */
export function fetchTenantUserUpdateStatus(id: string, status: CommonStatus) {
  return http.patch(`/sys/tenant-user/${id}/status`, { status })
}
