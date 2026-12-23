import type { DeptPositionAssignParams, DeptPositionListResult } from './dept-position.types'
import { http } from '@panova/framework/service/request'

/**
 * 查询指定部门已分配的岗位关联及部门版本
 *
 * @param deptId 目标部门 ID
 * @returns 部门版本及岗位关联列表
 */
export function fetchDeptPositionList(deptId: string) {
  return http.get<DeptPositionListResult>(`/sys/dept/position/${deptId}`)
}

/**
 * 分配部门岗位（差异增删；`positionIds` 为空数组等同于清空全部）
 *
 * @param data 本次要保存的部门岗位分配关系
 * @returns 保存后的部门版本号
 */
export function fetchDeptPositionAssign(data: DeptPositionAssignParams) {
  return http.put<number>('/sys/dept/position', data)
}
