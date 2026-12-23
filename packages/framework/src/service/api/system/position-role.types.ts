/** 岗位与角色的关联数据，字段与后端 `SysPositionRoleVO` 一一对应 */
export interface PositionRoleRelationResult {
  id: string
  positionId: string
  roleId: string
}

/** 岗位已分配的角色及岗位版本号 */
export interface PositionRoleListResult {
  /** 岗位角色关联列表 */
  items: PositionRoleRelationResult[]
  /** 岗位版本号 */
  version: number
}

/** 岗位角色批量分配参数 */
export type PositionRoleAssignParams = Pick<PositionRoleRelationResult, 'positionId'> & {
  roleIds: string[]
  /** 岗位版本号 */
  version: number
}
