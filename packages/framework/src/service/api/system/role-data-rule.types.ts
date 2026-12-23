import type { DataScopeAction, DataScopeType } from '@panova/framework/enums'
import type { FilterGroup } from './table-filter.types'

/** 可配置数据权限的资源 */
export interface DataResourceResult {
  code: string
  label: string
  tableName?: string
  supportedScopeTypes: DataScopeType[]
  filterable: boolean
}

/** 角色在某个资源上的数据权限配置 */
export interface RoleDataRuleResult {
  roleId: string
  resourceCode: string
  action: string
  scopeType: string
  scopeIds?: string
  scopeFilter?: string
}

/** 角色已保存的数据权限规则及角色版本号 */
export interface RoleDataRuleListResult {
  /** 角色数据规则列表 */
  rules: RoleDataRuleResult[]
  /** 角色版本号 */
  version: number
}

/** 单个资源的数据权限提交项 */
export type RoleDataRuleItemParams = Pick<RoleDataRuleResult, 'resourceCode'> & {
  action: DataScopeAction
  scopeType: DataScopeType
  scopeIds?: string[]
  scopeFilter?: FilterGroup | null
}

/** 角色数据权限分配参数 */
export type RoleDataRuleAssignParams = Pick<RoleDataRuleResult, 'roleId'> & {
  rules: RoleDataRuleItemParams[]
  /** 角色版本号 */
  version: number
}
