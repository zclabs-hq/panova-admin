import type { RouteRecordRaw } from 'vue-router'
import type { RouterHostOptions } from './host'
import type { AppNamespace } from './namespaces'
import { ROUTE_NAME, ROUTE_PATH } from '@panova/framework/constants'
import { defineComponent } from 'vue'
import { getRouterHost } from './host'
import { NAMESPACES } from './namespaces'
import { getHostStaticMenu } from './static-menu'

// 应用启动就存在的静态路由表：登录页、默认入口、各后台布局和错误页（插件路由由 plugin-routing.ts 统一管理生命周期）

/** 根入口重定向使用的空路由出口 */
const RootRedirectOutlet = defineComponent({
  name: 'RootRedirectOutlet',
  setup: () => () => null,
})

/**
 * 登录后挂在对应后台分区下的宿主静态页面；插件分区静态路由交由插件路由同步器按后端能力动态增删
 *
 * @param namespace 当前后台分区
 * @returns 宿主静态页列表
 */
export function createStaticPages(namespace: AppNamespace): RouteRecordRaw[] {
  return getRouterHost().createStaticPages?.(namespace) ?? []
}

/**
 * 启动时挂在布局下的宿主静态菜单路由
 *
 * @param namespace 当前后台分区
 * @returns 不依赖登录菜单的宿主页面
 */
function createNamespaceChildren(namespace: AppNamespace): RouteRecordRaw[] {
  return getHostStaticMenu(namespace).routes
}

/**
 * 根据分区配置创建后台布局路由
 *
 * @param namespace 当前后台的路径、布局和默认页配置
 * @returns 可直接注册到 Vue Router 的后台布局路由
 */
function createNamespaceRoute(namespace: AppNamespace): RouteRecordRaw {
  return {
    path: namespace.prefix,
    name: namespace.layoutName,
    component: namespace.layoutView,
    redirect: namespace.defaultPath === namespace.prefix
      ? undefined
      : namespace.defaultPath,
    meta: { title: `route.${namespace.key}.title`, namespace: namespace.key },
    children: createNamespaceChildren(namespace),
  }
}

/** 根路径只作为统一入口，最终打开平台后台还是租户后台由当前登录身份决定 */
const rootRoutes: RouteRecordRaw[] = [
  {
    path: '/',
    component: RootRedirectOutlet,
  },
  {
    path: ROUTE_PATH.DASHBOARD,
    component: RootRedirectOutlet,
  },
  {
    path: ROUTE_PATH.PROFILE,
    component: RootRedirectOutlet,
  },
  {
    path: ROUTE_PATH.SETTING,
    component: RootRedirectOutlet,
  },
  {
    path: ROUTE_PATH.MESSAGE_LINK,
    component: RootRedirectOutlet,
  },
]

/**
 * 构建应用启动时的静态路由表，包括认证页、根入口、后台布局、插件顶层路由与错误页
 *
 * @param host 宿主提供的认证页与错误页加载器
 * @returns 初始静态路由列表
 */
export function buildInitialRoutes(host: RouterHostOptions): RouteRecordRaw[] {
  // 登录等公开页面不使用后台布局
  const authRoutes: RouteRecordRaw[] = [
    {
      path: ROUTE_PATH.LOGIN,
      name: ROUTE_NAME.LOGIN,
      component: host.authPages.login,
      meta: { title: 'route.login' },
    },
    {
      // 扫码平台的回调地址；登录前和已登录绑定第三方账号时都会进入
      path: `${ROUTE_PATH.OAUTH_CALLBACK}/:provider`,
      name: ROUTE_NAME.OAUTH_CALLBACK,
      component: host.authPages.oauthCallback,
      meta: { title: 'route.oauthCallback' },
    },
  ]

  // 各后台的布局路由
  const namespaceRoutes: RouteRecordRaw[] = Object.values(NAMESPACES).map(createNamespaceRoute)

  // 403/503/404 错误页路由，匹配所有路径的 404 放在最后
  const errorRoutes: RouteRecordRaw[] = [
    {
      path: ROUTE_PATH.FORBIDDEN,
      name: ROUTE_NAME.FORBIDDEN,
      component: host.errorPages.forbidden,
      meta: { title: 'route.forbidden' },
    },
    {
      path: ROUTE_PATH.SERVICE_UNAVAILABLE,
      name: ROUTE_NAME.SERVICE_UNAVAILABLE,
      component: host.errorPages.serviceUnavailable,
      meta: { title: 'route.serviceUnavailable' },
    },
    {
      path: '/:pathMatch(.*)*',
      name: ROUTE_NAME.NOT_FOUND,
      component: host.errorPages.notFound,
      meta: { title: 'route.notFound' },
    },
  ]

  return [
    ...authRoutes,
    ...rootRoutes,
    ...namespaceRoutes,
    ...errorRoutes,
  ]
}
