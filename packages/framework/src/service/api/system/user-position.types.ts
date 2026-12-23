import type { CommonStatus } from '@panova/framework/enums'

/** 用户与岗位的关联数据，字段与后端 `SysUserPositionVO` 一一对应 */
export interface SysUserPositionResult {
  id: string
  userId: string
  positionId: string
  deptId: string
  /** 是否主岗位：0-否 1-是 */
  primaryFlag: CommonStatus
  /** 岗位名称，由后端一并返回 */
  positionName?: string
  /** 部门名称，由后端一并返回 */
  deptName?: string
}
