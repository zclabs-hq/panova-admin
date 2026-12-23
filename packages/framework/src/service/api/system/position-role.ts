import type { PositionRoleAssignParams, PositionRoleListResult } from './position-role.types'
import { http } from '@panova/framework/service/request'

/** 岗位与角色关联接口 */

/**
 * 查询指定岗位已分配的角色及岗位版本
 *
 * @param positionId 目标岗位 ID
 * @returns 岗位版本及角色关联列表
 */
export function fetchPositionRoleList(positionId: string) {
  return http.get<PositionRoleListResult>(`/sys/position/role/${positionId}`)
}

/**
 * 分配岗位角色（差异增删；`roleIds` 为空数组等同于清空所有分配）
 *
 * @param data 本次要保存的岗位角色分配关系
 * @returns 保存后的岗位版本号
 */
export function fetchPositionRoleAssign(data: PositionRoleAssignParams) {
  return http.put<number>('/sys/position/role', data)
}
