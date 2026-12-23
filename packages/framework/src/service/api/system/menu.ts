import type { CommonStatus } from '@panova/framework/enums'
import type { MenuCreateParams, MenuUpdateParams, SysMenuResult } from './menu.types'
import { http } from '@panova/framework/service/request'

/**
 * 查询当前工作区唯一的菜单树，供菜单管理和角色授权共用
 *
 * @returns 当前工作区菜单树
 */
export function fetchMenuTree() {
  return http.get<SysMenuResult[]>('/sys/menu/tree')
}

/**
 * 获取菜单详情
 *
 * @param id 要查询的菜单 ID
 * @returns 菜单
 */
export function fetchMenuById(id: string) {
  return http.get<SysMenuResult>(`/sys/menu/${id}`)
}

/**
 * 创建菜单
 *
 * @param data 新增菜单时填写的字段
 * @returns 菜单创建结果
 */
export function fetchMenuCreate(data: MenuCreateParams) {
  return http.post('/sys/menu', data)
}

/**
 * 更新菜单
 *
 * @param data 编辑菜单时提交的字段
 * @returns 菜单更新结果
 */
export function fetchMenuUpdate(data: MenuUpdateParams) {
  return http.put('/sys/menu', data)
}

/**
 * 批量删除菜单
 * 单条删除传 `[id]` 即可
 *
 * @param ids 要批量删除的菜单 ID
 * @returns 菜单删除结果
 */
export function fetchMenuDelete(ids: string[]) {
  return http.delete('/sys/menu', { data: ids })
}

/**
 * 切换菜单状态：PATCH /sys/menu/{id}/status
 *
 * @param id 要保存的菜单 ID
 * @param status 菜单的新状态
 * @returns 菜单状态更新结果
 */
export function fetchMenuToggleStatus(id: string, status: CommonStatus) {
  return http.patch(`/sys/menu/${id}/status`, { status })
}
