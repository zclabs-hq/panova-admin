import type { CommonStatus } from '@panova/framework/enums'

/** 用户与组织的关联数据，字段与后端 `SysUserOrgVO` 一一对应 */
export interface SysUserOrgResult {
  id: string
  userId: string
  orgId: string
  /** 是否主部门：0-否 1-是 */
  primaryFlag: CommonStatus
  /** 是否负责人：0-否 1-是 */
  principalFlag: CommonStatus
  /** 组织名称，由后端一并返回，列表可以直接展示 */
  orgName?: string
}
