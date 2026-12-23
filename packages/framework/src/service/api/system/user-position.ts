import type { SysUserPositionResult } from './user-position.types'
import { http } from '@panova/framework/service/request'

/**
 * 查询指定用户已分配的岗位
 *
 * @param userId 目标用户 ID
 * @returns 用户岗位列表
 */
export function fetchUserPositionList(userId: string) {
  return http.get<SysUserPositionResult[]>(`/sys/user/position/${userId}`)
}

/**
 * 设置当前用户在指定部门下的主岗位
 *
 * @param positionId 目标岗位 ID
 * @param deptId 目标部门 ID
 * @returns 主岗位设置结果
 */
export function fetchUserPositionSetPrimary(positionId: string, deptId: string) {
  return http.put(`/sys/user/me/position/primary/${positionId}/${deptId}`)
}
