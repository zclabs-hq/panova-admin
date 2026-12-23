import type { DeptCreateParams, DeptSearchParams, DeptUpdateParams, SysDeptResult, SysDeptStatusImpactResult, SysDeptTreeResult } from './dept.types'
import { http } from '@panova/framework/service/request'

/**
 * 查询部门树
 *
 * @param params 部门搜索参数
 * @returns 部门树列表
 */
export function fetchDeptTree(params: DeptSearchParams = {}) {
  return http.get<SysDeptTreeResult[]>('/sys/dept/tree', params)
}

/**
 * 获取部门详情
 *
 * @param id 要查询的部门 ID
 * @returns 部门
 */
export function fetchDeptById(id: string) {
  return http.get<SysDeptResult>(`/sys/dept/${id}`)
}

/**
 * 创建部门
 *
 * @param data 新增部门时填写的字段
 * @returns 部门创建结果
 */
export function fetchDeptCreate(data: DeptCreateParams) {
  return http.post('/sys/dept', data)
}

/**
 * 更新部门
 *
 * @param data 编辑部门时提交的字段
 * @returns 部门更新结果
 */
export function fetchDeptUpdate(data: DeptUpdateParams) {
  return http.put('/sys/dept', data)
}

/**
 * 统计停用部门时需要一并停用的下级，即仍在启用的各层下级部门
 *
 * @param id 要停用的部门 ID
 * @returns 启用的下级部门数
 */
export function fetchDeptDisableImpact(id: string) {
  return http.get<SysDeptStatusImpactResult>(`/sys/dept/${id}/disable-impact`)
}

/**
 * 统计启用部门时可以一并启用的下级，即已停用的各层下级部门
 *
 * @param id 要启用的部门 ID
 * @returns 停用的下级部门数
 */
export function fetchDeptEnableImpact(id: string) {
  return http.get<SysDeptStatusImpactResult>(`/sys/dept/${id}/enable-impact`)
}

/**
 * 批量删除部门
 * 单条删除传 `[id]` 即可
 *
 * @param ids 要批量删除的部门 ID
 * @returns 部门删除结果
 */
export function fetchDeptDelete(ids: string[]) {
  return http.delete('/sys/dept', { data: ids })
}
