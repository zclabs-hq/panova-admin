import type { FetchRequestContext, PageResult } from '@panova/framework/service/types'
import type { TenantPlanCreateParams, TenantPlanMenuPreviewResult, TenantPlanMenuResetParams, TenantPlanPageParams, TenantPlanResult, TenantPlanUpdateParams } from './tenant-plan.types'
import type { TenantResult } from './tenant.types'
import { http } from '@panova/framework/service/request'

/**
 * 查询套餐列表
 * @param params 接口请求参数
 * @param context 分页请求上下文
 */
export function fetchTenantPlanPage(params: TenantPlanPageParams, context?: FetchRequestContext) {
  return http.post<PageResult<TenantPlanResult>>('/sys/tenant-plan/page', params, { signal: context?.signal })
}

/**
 * 读取编辑前的套餐详情
 * @param id 记录 ID
 */
export function fetchTenantPlanById(id: string) {
  return http.get<TenantPlanResult>(`/sys/tenant-plan/${id}`)
}

/**
 * 查询可分配套餐，并保留当前已分配的停用套餐
 * @param currentId 当前已分配套餐 ID，用于保留停用选项
 */
export function fetchTenantPlanOptions(currentId?: string) {
  return http.get<TenantPlanResult[]>('/sys/tenant-plan/options', { currentId })
}

/**
 * 创建套餐
 * @param params 接口请求参数
 */
export function fetchTenantPlanCreate(params: TenantPlanCreateParams) {
  return http.post<string>('/sys/tenant-plan', params)
}

/**
 * 修改套餐
 * @param params 接口请求参数
 */
export function fetchTenantPlanUpdate(params: TenantPlanUpdateParams) {
  return http.put('/sys/tenant-plan', params)
}

/**
 * 删除套餐，被租户引用时由后端拒绝
 * @param ids 待删除的套餐 ID
 */
export function fetchTenantPlanDelete(ids: string[]) {
  return http.delete('/sys/tenant-plan', { data: ids })
}

/**
 * 平台只调整配额，带版本号避免覆盖其他修改
 * @param id 记录 ID
 * @param params 接口请求参数
 */
export function fetchTenantQuotaUpdate(id: string, params: Pick<TenantResult, 'version' | 'quotaOverrides'>) {
  return http.put(`/sys/tenant/${id}/quota`, params)
}

/**
 * 预览当前套餐与租户菜单的差异
 * @param id 记录 ID
 */
export function fetchTenantPlanMenuPreview(id: string) {
  return http.get<TenantPlanMenuPreviewResult>(`/sys/tenant-menu/${id}/reset-by-plan`)
}

/**
 * 按已预览版本和目标菜单集合应用套餐菜单
 * @param id 租户 ID
 * @param params 预览得到的版本信息与预期菜单 ID 列表
 */
export function fetchTenantPlanMenuReset(id: string, params: TenantPlanMenuResetParams) {
  return http.post<number>(`/sys/tenant-menu/${id}/reset-by-plan`, params)
}
