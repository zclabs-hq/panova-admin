import type { MenuType } from '../generated'
import { MENU_TYPE } from '../generated'

/**
 * 判断是否目录节点
 *
 * @param type 菜单节点类型
 * @returns 是否目录节点
 */
export function isMenuDirectory(type: MenuType | number): boolean {
  return type === MENU_TYPE.DIRECTORY
}

/**
 * 判断是否页面菜单节点
 *
 * @param type 菜单节点类型
 * @returns 是否页面菜单节点
 */
export function isMenuPage(type: MenuType | number): boolean {
  return type === MENU_TYPE.MENU
}

/**
 * 判断是否按钮权限节点
 *
 * @param type 菜单节点类型
 * @returns 是否按钮权限节点
 */
export function isMenuButton(type: MenuType | number): boolean {
  return type === MENU_TYPE.BUTTON
}
