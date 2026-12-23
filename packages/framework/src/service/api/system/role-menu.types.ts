/** 角色已授权的菜单 ID 及角色版本号 */
export interface RoleMenuSelectionResult {
  /** 已授权菜单 ID 列表 */
  menuIds: string[]
  /** 角色版本号 */
  version: number
}

/** 角色菜单批量分配参数 */
export interface RoleMenuAssignParams {
  /** 角色 ID */
  roleId: string
  /** 菜单 ID 列表，包含目录、菜单和按钮 */
  menuIds: string[]
  /** 角色版本号 */
  version: number
}
