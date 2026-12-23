import type { RoleUserAssignType } from '@panova/framework/enums'
import type { SysRoleResult } from './role.types'

/** 用户已绑定的角色及用户版本号 */
export interface UserRoleListResult {
  /** 用户有效角色列表 */
  roles: SysRoleResult[]
  /** 用户版本号 */
  version: number
}

/** 角色维度用户绑定 / 解绑参数 */
export interface RoleUserAssignParams {
  /** 角色 ID */
  roleId: string
  /** 用户 ID 列表 */
  userIds: string[]
  /** 操作类型 */
  type: RoleUserAssignType
}
