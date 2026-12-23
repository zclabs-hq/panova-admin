import type { AppNamespace } from './namespaces'
import { getPluginMenus } from '@panova/kit'
import { getRouterHost } from './host'
import { transformRoutes } from './transform'

/**
 * 构建宿主自身在指定后台分区的静态菜单及对应路由，不随插件能力动态启停
 *
 * @param namespace 当前后台分区
 * @returns 宿主静态路由与侧边栏菜单分组
 */
export function getHostStaticMenu(namespace: AppNamespace) {
  const hostMenus = getRouterHost().menus?.[namespace.key] ?? []

  return transformRoutes(hostMenus, namespace)
}

/**
 * 构建当前可用插件在指定后台分区注册的静态菜单及对应路由
 *
 * @param namespace 当前后台分区
 * @returns 插件静态路由与侧边栏菜单分组
 */
export function getPluginStaticMenu(namespace: AppNamespace) {
  const pluginMenus = getPluginMenus(namespace.key)

  return transformRoutes(pluginMenus, namespace)
}

/**
 * 构建指定后台分区的前端固定菜单及对应静态路由，合并宿主配置与已启用插件的静态菜单定义
 *
 * @param namespace 当前后台分区
 * @returns 转换后的静态路由与侧边栏菜单分组
 */
export function getStaticMenu(namespace: AppNamespace) {
  const hostMenus = getRouterHost().menus?.[namespace.key] ?? []

  const pluginMenus = getPluginMenus(namespace.key)

  return transformRoutes([
    ...hostMenus,
    ...pluginMenus,
  ], namespace)
}
