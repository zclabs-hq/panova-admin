import type { RouterHostOptions } from './host'
import { createRouter, createWebHistory } from 'vue-router'
import { setupRouterGuards } from './guards'
import { setRouterHost } from './host'
import { syncPluginRoutes } from './plugin-routing'
import { setupPreloadErrorNotice } from './preload-error'
import { buildInitialRoutes } from './routes'

/** 应用路由实例，后续由 `setupAppRouter` 注册初始路由并按当前身份动态注册菜单路由 */
const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [],
  scrollBehavior: () => ({ left: 0, top: 0 }),
})

setupRouterGuards(router)
setupPreloadErrorNotice()

/**
 * 注入宿主应用的布局、页面与扫描模块，并注册初始静态路由及插件路由生命周期同步
 * 必须在 `installPlugins` 之后、`app.use(router)` 之前调用
 *
 * @param host 宿主路由资源配置
 */
export function setupAppRouter(host: RouterHostOptions): void {
  setRouterHost(host)
  for (const route of buildInitialRoutes(host)) {
    router.addRoute(route)
  }
  syncPluginRoutes(router)
}

export { default as KeepAliveOutlet } from './components/KeepAliveOutlet.vue'
export type { RouterHostOptions } from './host'
export type { AppNamespace } from './namespaces'
export { syncPluginRoutes } from './plugin-routing'
export { withRouteName } from './transform'
export type { LocationQuery, LocationQueryRaw, RouteRecordRaw } from 'vue-router'
export { onBeforeRouteLeave, useRoute } from 'vue-router'

export default router
