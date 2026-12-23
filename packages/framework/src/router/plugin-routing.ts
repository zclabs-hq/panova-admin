import type { Router, RouteRecordRaw } from 'vue-router'
import { getPluginRoutes } from '@panova/kit'
import { addAuthRoute } from './auth-routing'
import { NAMESPACES } from './namespaces'
import { getPluginStaticMenu } from './static-menu'

/** 当前已注册的插件静态路由与静态菜单路由移除句柄 */
let pluginRouteRemovers: Array<() => void> = []

/**
 * 卸载所有已注册的插件路由句柄
 */
function clearPluginRoutes(): void {
  for (const remove of pluginRouteRemovers)
    remove()
  pluginRouteRemovers = []
}

/**
 * 将单条插件静态路由安全加入指定命名空间或顶层路由，并收集移除句柄
 *
 * @param router 应用路由实例
 * @param route 待注册路由
 * @param namespaceKey 可选分区键，缺省时注册为顶层路由
 */
function registerPluginRoute(router: Router, route: RouteRecordRaw, namespaceKey?: string): void {
  if (route.name && router.hasRoute(route.name))
    return

  if (namespaceKey) {
    const namespace = Object.values(NAMESPACES).find(item => item.key === namespaceKey)

    if (!namespace)
      return

    const remove = addAuthRoute(namespace, route)

    if (remove)
      pluginRouteRemovers.push(remove)
    return
  }

  pluginRouteRemovers.push(router.addRoute(route))
}

/**
 * 按当前可用插件清单重新同步所有插件静态路由与插件静态菜单路由
 *
 * @param router 应用路由实例
 */
export function syncPluginRoutes(router: Router): void {
  // 1. 卸载上一次注册的全部插件路由
  clearPluginRoutes()

  // 2. 重新注册可用插件的顶层静态路由、分区静态路由与静态菜单路由
  for (const route of getPluginRoutes())
    registerPluginRoute(router, route)

  for (const namespace of Object.values(NAMESPACES)) {
    for (const route of getPluginRoutes(namespace.key))
      registerPluginRoute(router, route, namespace.key)

    for (const route of getPluginStaticMenu(namespace).routes)
      registerPluginRoute(router, route, namespace.key)
  }
}
