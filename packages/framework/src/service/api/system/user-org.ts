import type { SysUserOrgResult } from './user-org.types'
import { http } from '@panova/framework/service/request'

/**
 * 查询指定用户已分配的组织
 *
 * @param userId 目标用户 ID
 * @returns 用户组织列表
 */
export function fetchUserOrgList(userId: string) {
  return http.get<SysUserOrgResult[]>(`/sys/user/org/${userId}`)
}

/**
 * 设置当前用户主组织
 *
 * @param orgId 目标组织 ID
 * @returns 主组织设置结果
 */
export function fetchUserOrgSetPrimary(orgId: string) {
  return http.put(`/sys/user/me/org/primary/${orgId}`)
}
