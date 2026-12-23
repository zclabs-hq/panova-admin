import type { OrgCreateParams, OrgSearchParams, OrgUpdateParams, SysOrgResult, SysOrgStatusImpactResult, SysOrgTreeResult } from './org.types'
import { http } from '@panova/framework/service/request'

/**
 * 查询组织树
 *
 * @param data 组织搜索参数
 * @returns 组织树列表
 */
export function fetchOrgTree(data: OrgSearchParams = {}) {
  return http.post<SysOrgTreeResult[]>('/sys/org/tree', data)
}

/**
 * 获取组织详情
 *
 * @param id 要查询的组织 ID
 * @returns 组织
 */
export function fetchOrgById(id: string) {
  return http.get<SysOrgResult>(`/sys/org/${id}`)
}

/**
 * 创建组织
 *
 * @param data 新增组织时填写的字段
 * @returns 组织创建结果
 */
export function fetchOrgCreate(data: OrgCreateParams) {
  return http.post('/sys/org', data)
}

/**
 * 更新组织
 *
 * @param data 编辑组织时提交的字段
 * @returns 组织更新结果
 */
export function fetchOrgUpdate(data: OrgUpdateParams) {
  return http.put('/sys/org', data)
}

/**
 * 统计停用组织时需要一并停用的下级，即仍在启用的下级组织和部门
 *
 * @param id 要停用的组织 ID
 * @returns 启用的下级组织数和部门数
 */
export function fetchOrgDisableImpact(id: string) {
  return http.get<SysOrgStatusImpactResult>(`/sys/org/${id}/disable-impact`)
}

/**
 * 统计启用组织时可以一并启用的下级，即已停用的下级组织和部门
 *
 * @param id 要启用的组织 ID
 * @returns 停用的下级组织数和部门数
 */
export function fetchOrgEnableImpact(id: string) {
  return http.get<SysOrgStatusImpactResult>(`/sys/org/${id}/enable-impact`)
}

/**
 * 批量删除组织
 * 单条删除传 `[id]` 即可
 *
 * @param ids 要批量删除的组织 ID
 * @returns 组织删除结果
 */
export function fetchOrgDelete(ids: string[]) {
  return http.delete('/sys/org', { data: ids })
}
