import type { FetchRequestContext } from '@panova/framework/service/types'
import type { SysMenuResult } from './menu.types'
import type {
  TenantMenuActivateParams,
  TenantMenuOverrideParams,
  TenantMenuPageParams,
  TenantMenuPageResult,
} from './tenant-menu.types'
import { http } from '@panova/framework/service/request'

// 租户菜单的后端接口：查询、激活可用菜单、覆盖展示配置

/**
 * 分页查询租户菜单列表
 *
 * @param data 分页、筛选和排序条件
 * @param context 请求上下文，可用取消信号（signal）终止过期请求
 * @returns 租户菜单分页结果及目标租户版本
 */
export function fetchTenantMenuList(data: TenantMenuPageParams, context?: FetchRequestContext) {
  return http.post<TenantMenuPageResult>('/sys/tenant-menu/page', data, { signal: context?.signal })
}

/** 查询平台可开通给租户的菜单树 */
export function fetchTenantMenuAssignableTree() {
  return http.get<SysMenuResult[]>('/sys/tenant-menu/assignable-tree')
}

/**
 * 保存租户可用的菜单；必须传完整列表与租户版本，未包含的菜单会被取消
 *
 * @param data 租户 ID、租户版本和本次要保留的完整菜单 ID 列表
 * @returns 保存后的租户版本号
 */
export function fetchTenantMenuActivate(data: TenantMenuActivateParams) {
  return http.post<number>('/sys/tenant-menu/activate', data)
}

/**
 * 覆盖租户菜单展示配置
 *
 * @param data 租户菜单关系 ID、版本及名称、排序等展示配置
 * @returns 保存后的关系版本号
 */
export function fetchTenantMenuOverride(data: TenantMenuOverrideParams) {
  return http.put<number>('/sys/tenant-menu/override', data)
}
