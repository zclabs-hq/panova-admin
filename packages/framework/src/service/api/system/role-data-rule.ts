import type {
  DataResourceResult,
  RoleDataRuleAssignParams,
  RoleDataRuleListResult,
} from './role-data-rule.types'
import type { TableFilterFieldResult } from './table-filter.types'
import { http } from '@panova/framework/service/request'

/**
 * 读取当前工作区可分配数据范围的资源目录
 */
export function fetchDataResources() {
  return http.get<DataResourceResult[]>('/sys/role/data-rule/resources')
}

/**
 * 读取目标角色已经保存的完整资源规则及角色版本
 * @param roleId 当前工作区内的目标角色 ID
 */
export function fetchRoleDataRules(roleId: string) {
  return http.get<RoleDataRuleListResult>(`/sys/role/data-rule/${roleId}`)
}

/**
 * 读取资源授权筛选允许使用的字段目录
 * @param resourceCode 需要读取授权字段的数据资源编码
 */
export function fetchRoleDataRuleFields(resourceCode: string) {
  return http.get<TableFilterFieldResult[]>('/sys/role/data-rule/fields', { resourceCode })
}

/**
 * 全量替换角色资源规则，调用方需包含应保留的其他资源
 * @param params 该角色的完整资源规则快照，接口采用全量替换
 * @returns 保存后的角色版本号
 */
export function fetchRoleDataRuleAssign(params: RoleDataRuleAssignParams) {
  return http.put<number>('/sys/role/data-rule', params)
}
