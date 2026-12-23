import type { CommonStatus } from '@panova/framework/enums'
import type { FetchRequestContext, PageResult } from '@panova/framework/service/types'
import type { RoleCreateParams, RolePageParams, RoleUpdateParams, SysRoleResult } from './role.types'
import { http } from '@panova/framework/service/request'

/**
 * 分页查询角色列表
 *
 * @param params 分页、筛选和排序条件
 * @param context 请求上下文，可用取消信号（signal）终止过期请求
 * @returns 角色分页结果
 */
export function fetchRoleList(params: RolePageParams, context?: FetchRequestContext) {
  return http.post<PageResult<SysRoleResult>>('/sys/role/page', params, { signal: context?.signal })
}

/**
 * 获取角色详情
 *
 * @param id 要查询的角色 ID
 * @returns 角色
 */
export function fetchRoleById(id: string) {
  return http.get<SysRoleResult>(`/sys/role/${id}`)
}

/**
 * 创建角色
 *
 * @param data 新增角色时填写的字段
 * @returns 角色创建结果
 */
export function fetchRoleCreate(data: RoleCreateParams) {
  return http.post('/sys/role', data)
}

/**
 * 更新角色
 *
 * @param data 编辑角色时提交的字段
 * @returns 角色更新结果
 */
export function fetchRoleUpdate(data: RoleUpdateParams) {
  return http.put('/sys/role', data)
}

/**
 * 批量删除角色
 * 单条删除传 `[id]` 即可
 *
 * @param ids 要批量删除的角色 ID
 * @returns 角色删除结果
 */
export function fetchRoleDelete(ids: string[]) {
  return http.delete('/sys/role', { data: ids })
}

/**
 * 切换角色状态：PATCH /sys/role/{id}/status
 *
 * @param id 要保存的角色 ID
 * @param status 角色的新状态
 * @returns 角色状态更新结果
 */
export function fetchRoleToggleStatus(id: string, status: CommonStatus) {
  return http.patch(`/sys/role/${id}/status`, { status })
}
