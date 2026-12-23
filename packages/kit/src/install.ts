import type { App } from 'vue'
import type {
  InstallPluginsOptions,
  PanovaPlugin,
  PluginDeclarationLoader,
  PluginDeclarationMap,
  PluginHostType,
  PluginLocaleLoader,
  PluginViewLoader,
} from './types'
import { shallowRef } from 'vue'
import { registerPluginCapabilities } from './capabilities'
import { addInstalledPlugins, getActiveInstalledPlugins, getInactiveInstalledPlugins } from './plugins'
import { registerPluginSlots, setSlotPermissionChecker } from './slots'

/** 宿主补充类型（未补充时回退到默认类型） */
type HostRouteType = PluginHostType<'route', unknown>
type HostMenuType = PluginHostType<'menu', unknown>
type HostLocaleType = Extract<PluginHostType<'locale', string>, string>

/** 插件注册的语言包加载器 */
const pluginLocaleLoaders = shallowRef<Partial<Record<string, PluginLocaleLoader[]>>>({})

/**
 * 批量合并插件提供的多语言加载器
 *
 * @param plugins 本次新安装的插件列表
 */
function registerPluginLocales(plugins: readonly PanovaPlugin[]): void {
  const entries = plugins
    .flatMap(plugin => Object.entries(plugin.locales ?? {}))
    .filter((entry): entry is [string, PluginLocaleLoader] => Boolean(entry[1]))

  if (entries.length === 0)
    return

  const next: Partial<Record<string, PluginLocaleLoader[]>> = { ...pluginLocaleLoaders.value }

  for (const [locale, loader] of entries) {
    next[locale] = [
      ...(next[locale] ?? []),
      loader,
    ]
  }

  pluginLocaleLoaders.value = next
}

/**
 * 批量安装前端插件，按传入顺序登记插件、语言包、槽位与能力，再执行 `setup` 钩子；重复 ID 自动跳过
 *
 * @param app Vue 应用实例
 * @param plugins 要安装的插件列表
 * @param options 宿主集成选项（如按钮权限检查函数）
 */
export function installPlugins(
  app: App,
  plugins: readonly PanovaPlugin[],
  options?: InstallPluginsOptions,
): void {
  // 1. 登记宿主权限检查器，并按顺序筛选本次首次安装的插件
  if (options?.hasPermission)
    setSlotPermissionChecker(options.hasPermission)

  const added = addInstalledPlugins(plugins)

  // 2. 合并注册宿主内置槽位与新插件槽位，空插件列表时内置槽位仍生效
  registerPluginSlots(added, options?.slots)

  if (added.length === 0)
    return

  // 3. 批量注册新插件的语言包与能力，再执行应用级初始化钩子
  registerPluginLocales(added)
  registerPluginCapabilities(added)

  for (const plugin of added)
    plugin.setup?.(app)
}

/**
 * 合并所有可用插件的键值字典类声明
 *
 * @param select 从单个插件读取字典字段的函数
 * @returns 合并后的只读字典
 */
function collectActivePluginRecord<T>(
  select: (plugin: PanovaPlugin) => Record<string, T> | undefined,
): Readonly<Record<string, T>> {
  const merged: Record<string, T> = {}

  for (const record of getActiveInstalledPlugins().map(select)) {
    if (record)
      Object.assign(merged, record)
  }

  return merged
}

/**
 * 返回所有可用插件提供的视图模块映射
 *
 * @returns 视图路径与异步加载器的映射
 */
export function getPluginViews(): Readonly<Record<string, PluginViewLoader>> {
  return collectActivePluginRecord(plugin => plugin.views)
}

/**
 * 返回所有已安装但当前不可用插件提供的视图模块映射，用于区分“插件未启用”与“菜单路径配置错误”
 *
 * @returns 不可用插件的视图路径与异步加载器映射
 */
export function getInactivePluginViews(): Readonly<Record<string, PluginViewLoader>> {
  const merged: Record<string, PluginViewLoader> = {}

  for (const plugin of getInactiveInstalledPlugins()) {
    if (plugin.views)
      Object.assign(merged, plugin.views)
  }

  return merged
}

/**
 * 返回所有可用插件提供的指定类型页面附属声明
 *
 * @param kind 声明类型键名（如 `record`、`operationLog`、`approval` 或插件自定义键）
 * @returns 合并后的只读声明加载器映射
 */
export function getPluginDeclarations<TKey extends keyof PluginDeclarationMap>(
  kind: TKey,
): Readonly<Record<string, PluginDeclarationLoader<PluginDeclarationMap[TKey]>>> {
  return collectActivePluginRecord(plugin => plugin.declarations?.[kind])
}

/**
 * 获取指定分区的可用插件静态路由；未传分区键时返回顶层静态路由
 *
 * @param namespaceKey 后台分区键，如 `platform` 或 `workspace`
 * @returns 静态路由列表
 */
export function getPluginRoutes(namespaceKey?: string): HostRouteType[] {
  return getActiveInstalledPlugins()
    .flatMap(plugin => plugin.routes ?? [])
    .filter(routeDefinition => routeDefinition.namespace === namespaceKey)
    .map(routeDefinition => routeDefinition.route)
}

/**
 * 获取指定后台分区的可用插件静态菜单
 *
 * @param namespaceKey 后台分区键
 * @returns 静态菜单列表
 */
export function getPluginMenus(namespaceKey: string): HostMenuType[] {
  return getActiveInstalledPlugins()
    .flatMap(plugin => plugin.menus ?? [])
    .filter(menuDefinition => menuDefinition.namespace === namespaceKey)
    .flatMap(menuDefinition => menuDefinition.menus)
}

/**
 * 获取指定语言的插件语言包异步加载器列表
 *
 * @param locale 界面语言标识
 * @returns 异步加载器列表
 */
export function getPluginLocaleLoaders(locale: HostLocaleType): PluginLocaleLoader[] {
  return pluginLocaleLoaders.value[locale] ?? []
}
