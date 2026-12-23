import type { FetchRequestContext, PageResult } from '@panova/framework/service/types'
import type {
  TenantAggregateResult,
  TenantCreateParams,
  TenantPageParams,
  TenantResult,
  TenantStatusParams,
  TenantUpdateParams,
} from './tenant.types'
import { http } from '@panova/framework/service/request'

// 租户的后端接口

/**
 * 分页查询租户列表
 *
 * @param params 分页、筛选和排序条件
 * @param context 请求上下文，可用取消信号（signal）终止过期请求
 * @returns 租户分页结果
 */
export function fetchTenantList(params: TenantPageParams, context?: FetchRequestContext) {
  return http.post<PageResult<TenantResult>>('/sys/tenant/page', params, { signal: context?.signal })
}

/**
 * 获取租户详情
 *
 * @param id 要查询的租户 ID
 * @returns 租户详情
 */
export function fetchTenantById(id: string) {
  return http.get<TenantResult>(`/sys/tenant/${id}`)
}

/**
 * 获取租户资料、成员数量和所有者信息
 *
 * @param id 要查询的租户 ID
 * @returns 租户资料、成员数量和所有者信息
 */
export function fetchTenantAggregate(id: string): Promise<TenantAggregateResult> {
  return http.get<TenantAggregateResult>(`/sys/tenant/${id}/aggregate`)
}

/**
 * 创建租户
 *
 * @param data 新增租户时填写的字段
 * @returns 新建租户的 ID
 */
export function fetchTenantCreate(data: TenantCreateParams) {
  return http.post<string>('/sys/tenant', data)
}

/**
 * 更新租户
 *
 * @param data 编辑租户时提交的字段
 * @returns 租户更新结果
 */
export function fetchTenantUpdate(data: TenantUpdateParams) {
  return http.put('/sys/tenant', data)
}

/**
 * 批量删除租户
 * 单条删除传 `[id]` 即可
 *
 * @param ids 要批量删除的租户 ID
 * @returns 租户删除结果
 */
export function fetchTenantDelete(ids: string[]) {
  return http.delete('/sys/tenant', { data: ids })
}

/**
 * 更新租户状态：PATCH /sys/tenant/{id}/status
 *
 * @param id 要保存的租户 ID
 * @param params 租户的新状态
 * @returns 租户状态更新结果
 */
export function fetchTenantUpdateStatus(id: string, params: TenantStatusParams) {
  return http.patch(`/sys/tenant/${id}/status`, params)
}
