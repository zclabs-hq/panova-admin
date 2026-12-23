import type { FieldPermissionLevel } from '@panova/framework/enums'

/** 字段级权限资源下的单个受控字段，与后端 SysFieldResourceVO.Field 对应 */
export interface FieldResourceFieldResult {
  fieldKey: string
  label: string
  editable: boolean
  /** 是否为租户自定义受控字段 */
  custom: boolean
  /** 自定义字段定义 ID，仅动态字段返回 */
  definitionId?: string
  /** 自定义字段定义版本号，仅动态字段返回 */
  definitionVersion?: number
}

/** 可配置字段级权限的资源，与后端 SysFieldResourceVO 对应 */
export interface FieldResourceResult {
  resourceCode: string
  label: string
  fields: FieldResourceFieldResult[]
}

/** 角色在单个受控字段上的权限规则，与后端 SysRoleFieldRuleVO 对应 */
export interface RoleFieldRuleResult {
  roleId: string
  resourceCode: string
  fieldKey: string
  permissionLevel: FieldPermissionLevel
}

/** 角色已保存的字段权限规则及角色版本号 */
export interface RoleFieldRuleListResult {
  /** 角色字段权限规则列表 */
  rules: RoleFieldRuleResult[]
  /** 角色版本号 */
  version: number
}

/** 单条角色字段权限规则提交项 */
export type RoleFieldRuleEntryParams = Pick<RoleFieldRuleResult, 'resourceCode' | 'fieldKey' | 'permissionLevel'>

/** 角色字段权限替换保存参数 */
export interface RoleFieldRuleSaveParams {
  rules: RoleFieldRuleEntryParams[]
  /** 角色版本号 */
  version: number
  /** 加载目录时记录的受控自定义字段定义版本快照（无动态受控字段时传 `{}`） */
  definitionVersions: Record<string, number>
}
