import type { Component } from 'vue'
import { Circle } from '@lucide/vue'

/** 菜单没有配置图标，或图标名称找不到时使用的默认图标 */
const DEFAULT_ICON: Component = Circle

/** 在登录后加载，登录页只引入实际使用的图标 */
let iconMap: ReadonlyMap<string, Component> | undefined

/** 生成菜单前准备完整的图标表，加载失败时菜单仍可使用默认图标 */
export async function loadMenuIcons() {
  if (iconMap)
    return
  try {
    iconMap = (await import('./lucide-icons')).menuIcons
  }
  catch (error) {
    console.warn('[icons] Failed to load menu icons', error)
  }
}

/**
 * 按菜单保存的名称取 Lucide 图标
 * @param name 后端菜单配置的图标名，允许为空
 * @returns 命中的图标组件；名称缺失或未命中时返回默认图标
 */
export function getIcon(name?: string): Component {
  if (!name)
    return DEFAULT_ICON

  // 已保存的回收站菜单可能引用 Trash2，显示时使用 Trash 图标
  return iconMap?.get(name === 'Trash2'
    ? 'Trash'
    : name) ?? DEFAULT_ICON
}

/** 图标列表展示的名称，按字母排序 */
let iconNames: Nullable<readonly string[]> = null

/**
 * 列出全部标准图标名称，首次调用时计算并缓存
 * @returns 排序后的图标名称
 */
export function listIconNames(): readonly string[] {
  if (!iconMap)
    return []
  iconNames ??= Object.freeze([
    ...iconMap.keys(),
  ].toSorted())
  return iconNames
}
