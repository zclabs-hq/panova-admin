import type {
  FieldResourceResult,
  RoleFieldRuleListResult,
  RoleFieldRuleSaveParams,
} from './role-field-rule.types'
import { http } from '@panova/framework/service/request'

/**
 * 读取系统注册的可管控字段权限资源与字段列表
 */
export function fetchFieldResources() {
  return http.get<FieldResourceResult[]>('/sys/role-field-rule/resources')
}

/**
 * 读取指定角色已保存的字段权限规则及角色版本
 * @param roleId 当前工作区内的目标角色 ID
 */
export function fetchRoleFieldRules(roleId: string) {
  return http.get<RoleFieldRuleListResult>(`/sys/role-field-rule/role/${roleId}`)
}

/**
 * 整体覆盖保存指定角色的字段权限规则
 * @param roleId 当前工作区内的目标角色 ID
 * @param params 替换后的字段权限规则列表及动态字段目录版本快照
 * @returns 保存后的角色版本号
 */
export function fetchRoleFieldRuleSave(roleId: string, params: RoleFieldRuleSaveParams) {
  return http.put<number>(`/sys/role-field-rule/role/${roleId}`, params)
}
