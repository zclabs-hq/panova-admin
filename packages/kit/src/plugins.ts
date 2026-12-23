import type { PanovaPlugin } from './types'
import { shallowRef } from 'vue'
import { isBackendPluginEnabled } from './runtime'

/** 已安装的插件集合，按插件 ID 去重 */
const installedPlugins = shallowRef<ReadonlyMap<string, PanovaPlugin>>(new Map())

/**
 * 声明一个前端插件（仅用于提供完整类型提示）
 *
 * @param plugin 插件定义
 * @returns 原样返回的插件定义
 */
export function definePanovaPlugin(plugin: PanovaPlugin): PanovaPlugin {
  return plugin
}

/**
 * 判断某个插件是否已安装
 *
 * @param id 插件唯一标识
 * @returns 已安装时返回 true
 */
export function isPluginInstalled(id: string): boolean {
  return installedPlugins.value.has(id)
}

/**
 * 判断插件当前是否可用：前端已安装，且它依赖的后端模块或插件均已启用
 *
 * @param pluginOrId 插件 ID 或插件定义对象
 * @returns 插件与关联后端能力均可用时返回 true
 */
export function isPluginActive(pluginOrId: string | PanovaPlugin): boolean {
  const plugin = typeof pluginOrId === 'string'
    ? installedPlugins.value.get(pluginOrId)
    : pluginOrId

  if (!plugin || !installedPlugins.value.has(plugin.id))
    return false

  return plugin.backendPlugins?.every(isBackendPluginEnabled) ?? true
}

/**
 * 返回全部已安装的前端插件列表，按安装顺序排列（供菜单管理读取可选项）
 *
 * @returns 已安装的插件只读列表
 */
export function getInstalledPlugins(): readonly PanovaPlugin[] {
  return Array.from(installedPlugins.value.values())
}

/**
 * 返回当前可用的已安装插件列表，按安装顺序排列
 *
 * @returns 可用的已安装插件列表
 */
export function getActiveInstalledPlugins(): PanovaPlugin[] {
  return Array.from(installedPlugins.value.values()).filter(isPluginActive)
}

/**
 * 返回当前不可用的已安装插件列表（已安装但所依赖的后端能力未启用），按安装顺序排列
 *
 * @returns 不可用的已安装插件列表
 */
export function getInactiveInstalledPlugins(): PanovaPlugin[] {
  return Array.from(installedPlugins.value.values()).filter(plugin => !isPluginActive(plugin))
}

/**
 * 批量登记未安装的插件，跳过已存在 ID，返回本次新加入的插件列表
 *
 * @param plugins 要安装的插件列表
 * @returns 本次新加入的插件列表
 */
export function addInstalledPlugins(plugins: readonly PanovaPlugin[]): PanovaPlugin[] {
  const nextInstalled = new Map(installedPlugins.value)

  const added: PanovaPlugin[] = []

  for (const plugin of plugins) {
    if (nextInstalled.has(plugin.id))
      continue

    nextInstalled.set(plugin.id, plugin)
    added.push(plugin)
  }

  if (added.length > 0)
    installedPlugins.value = nextInstalled

  return added
}
