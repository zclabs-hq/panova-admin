import type { SysMenuResult } from './menu.types'
import type { RoleMenuAssignParams, RoleMenuSelectionResult } from './role-menu.types'
import { http } from '@panova/framework/service/request'

/**
 * 查询角色已有的菜单 ID 及角色版本，供菜单树显示当前勾选项
 *
 * @param roleId 目标角色 ID
 * @returns 角色版本与已授权菜单 ID 列表
 */
export function fetchRoleMenuIds(roleId: string) {
  return http.get<RoleMenuSelectionResult>(`/sys/role/menu/${roleId}/menu-ids`)
}

/**
 * 查询角色授权页的菜单树
 * 内置管理员可见当前工作区的完整菜单树，其他操作者只看见自己获授的菜单及其上级目录
 *
 * @returns 包含可授权菜单和导航目录的树
 */
export function fetchRoleAssignableMenuTree() {
  return http.get<SysMenuResult[]>('/sys/role/menu/assignable-tree')
}

/**
 * 分配角色菜单权限（差异增删）
 *
 * @param data 本次要保存的角色菜单权限分配关系
 * @returns 保存后的角色版本号
 */
export function fetchRoleMenuAssign(data: RoleMenuAssignParams) {
  return http.put<number>('/sys/role/menu', data)
}
