import type { Component } from 'vue'
import { Circle, icons } from '@lucide/vue'

/** 菜单没有配置图标，或图标名称找不到时使用的默认图标 */
const DEFAULT_ICON: Component = Circle

/** Lucide 的标准图标表存入普通 `Map`，按名称查找时不会命中原型属性 */
const LUCIDE_ICON_MAP = new Map<string, Component>(Object.entries(icons))

/**
 * 按菜单保存的名称取 Lucide 图标
 * @param name 后端菜单配置的图标名，允许为空
 * @returns 命中的图标组件；名称缺失或未命中时返回默认图标
 */
export function getIcon(name?: string): Component {
  if (!name)
    return DEFAULT_ICON

  // 已保存的回收站菜单可能引用 Trash2，显示时使用 Trash 图标
  if (name === 'Trash2')
    return icons.Trash
  return LUCIDE_ICON_MAP.get(name) ?? DEFAULT_ICON
}

/** 图标列表展示的名称，按字母排序 */
let iconNames: Nullable<readonly string[]> = null

/**
 * 列出全部标准图标名称，首次调用时计算并缓存
 * @returns 排序后的图标名称
 */
export function listIconNames(): readonly string[] {
  iconNames ??= Object.freeze([
    ...LUCIDE_ICON_MAP.keys(),
  ].toSorted())
  return iconNames
}
