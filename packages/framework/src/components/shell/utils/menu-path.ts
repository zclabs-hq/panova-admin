/** 菜单树的路径判断：高亮、展开、当前路径，以及目录下第一个页面或外链都从这里取，外壳各组件不再各写一份 */

import { findTreeNode } from '@panova/utils/tree'

/**
 * 判断当前页面路径是否属于菜单项路径
 *
 * @param menuPath 菜单配置的路由前缀
 * @param path 当前页面路径
 * @returns 路径相同或是菜单路径的下级时返回 true
 */
export function isMenuPathActive(menuPath: string | undefined, path: string): boolean {
  if (!menuPath)
    return false

  return path === menuPath || path.startsWith(`${menuPath}/`)
}

/**
 * 判断菜单节点或其下级节点是否包含指定页面
 *
 * @param item 待检查的菜单节点
 * @param path 当前页面路径
 * @returns 节点自身或任一下级命中时返回 true
 */
export function containsPath(item: App.MenuEntry, path: string): boolean {
  return isMenuPathActive(item.path, path) || (item.children?.some(child => containsPath(child, path)) ?? false)
}

/**
 * 找出当前页面在菜单树里的路径，从一级菜单一直到当前页
 *
 * @param items 要查找的菜单层级
 * @param path 当前页面路径
 * @returns 一级到当前页的菜单节点；页面不在菜单里时为空数组
 */
export function findMenuTrail(items: App.MenuEntry[], path: string): App.MenuEntry[] {
  const hit = items.find(item => containsPath(item, path))

  if (!hit)
    return []
  return [
    hit,
    ...findMenuTrail(hit.children ?? [], path),
  ]
}

/**
 * 判断菜单节点是不是能直接打开的页面：没有下级、有路由、不是外链
 *
 * @param item 待检查的菜单节点
 * @returns 是可打开的页面时返回 true
 */
function isOpenablePage(item: App.MenuEntry): boolean {
  return !item.children?.length && Boolean(item.path) && !item.linkUrl
}

/**
 * 找出目录下第一个可访问的页面，按树的顺序深度优先，跳过外链
 * 传入的本身就是页面时直接返回它的路径
 *
 * @param item 目录或页面
 * @returns 页面路径；目录下没有可打开的页面时为 undefined
 */
export function findFirstPagePath(item: App.MenuEntry): string | undefined {
  if (isOpenablePage(item))
    return item.path
  return findTreeNode(item.children ?? [], isOpenablePage)?.path
}

/**
 * 找出目录下第一个外链，按树的顺序深度优先
 * 只在目录下没有可打开的页面时使用
 *
 * @param item 目录
 * @returns 外链地址；目录下没有外链时为 undefined
 */
export function findFirstLinkUrl(item: App.MenuEntry): string | undefined {
  return findTreeNode(item.children ?? [], child => Boolean(child.linkUrl))?.linkUrl
}
