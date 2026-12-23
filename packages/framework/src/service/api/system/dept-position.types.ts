/** 部门与岗位的关联数据，字段与后端 `SysDeptPositionVO` 一一对应 */
export interface DeptPositionRelationResult {
  id: string
  deptId: string
  positionId: string
}

/** 部门已分配的岗位及部门版本号 */
export interface DeptPositionListResult {
  /** 部门岗位关联列表 */
  items: DeptPositionRelationResult[]
  /** 部门版本号 */
  version: number
}

/** 部门岗位批量分配参数 */
export type DeptPositionAssignParams = Pick<DeptPositionRelationResult, 'deptId'> & {
  positionIds: string[]
  /** 部门版本号 */
  version: number
}
