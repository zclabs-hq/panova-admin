import type { FetchRequestContext, PageResult } from '@panova/framework/service/types'
import type {
  RoleAssignedUserResult,
  RoleUserPageParams,
} from './role.types'
import type { RoleUserAssignParams, UserRoleListResult } from './user-role.types'
import { http } from '@panova/framework/service/request'

// 用户和角色绑定关系的后端接口：查角色、查已分配用户、按角色批量绑定解绑

/**
 * 查询指定用户已绑定的角色列表及用户版本：GET /sys/user/role/{userId}/roles
 *
 * @param userId 目标用户 ID
 * @returns 用户版本及有效角色列表
 */
export function fetchUserRoleList(userId: string) {
  return http.get<UserRoleListResult>(`/sys/user/role/${userId}/roles`)
}

/**
 * 分页查询指定角色已分配的用户，平台和租户的角色页共用
 *
 * @param roleId 目标角色 ID
 * @param data 分页、筛选和排序条件
 * @param context 请求上下文，可用取消信号（signal）终止过期请求
 * @returns 用户分页结果
 */
export function fetchRoleUserPage(roleId: string, data: RoleUserPageParams, context?: FetchRequestContext) {
  return http.post<PageResult<RoleAssignedUserResult>>(`/sys/user/role/${roleId}/users`, data, { signal: context?.signal })
}

/**
 * 角色维度批量绑定或解绑用户
 *
 * 后端要求 roleId 路径与请求体一致，由该函数统一从 `data.roleId` 填入 URL
 *
 * @param data 本次要保存的用户分配关系
 * @returns 角色成员分配结果
 */
export function fetchRoleUsersAssign(data: RoleUserAssignParams) {
  return http.put(`/sys/user/role/${data.roleId}/users`, data)
}
