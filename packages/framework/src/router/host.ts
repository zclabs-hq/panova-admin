import type { AuthMenuEntry } from '@panova/framework/service/api'
import type { PluginDeclarationLoader, PluginDeclarationMap, PluginViewLoader } from '@panova/kit'
import type { RouteRecordRaw } from 'vue-router'
import type { AppNamespace } from './namespaces'

/** 宿主应用提供的布局、页面和按路径查找模块的映射表 */
export interface RouterHostOptions {
  /** 平台后台与租户工作区布局组件加载器 */
  layouts: {
    platform: PluginViewLoader
    workspace: PluginViewLoader
  }
  /** 登录与第三方授权回调公开页面加载器 */
  authPages: {
    login: PluginViewLoader
    oauthCallback: PluginViewLoader
  }
  /** 403 / 503 / 404 错误页面加载器 */
  errorPages: {
    forbidden: PluginViewLoader
    serviceUnavailable: PluginViewLoader
    notFound: PluginViewLoader
  }
  /** 宿主应用扫描到的页面组件模块 */
  viewModules: Record<string, PluginViewLoader>
  /** 宿主应用扫描到的记录页声明模块 */
  recordModules: Record<string, PluginDeclarationLoader<PluginDeclarationMap['record']>>
  /** 宿主应用扫描到的操作日志声明模块 */
  operationLogModules: Record<string, PluginDeclarationLoader<PluginDeclarationMap['operationLog']>>
  /** 宿主提供的登录后静态页构造器 */
  createStaticPages?: (namespace: AppNamespace) => RouteRecordRaw[]
  /** 宿主按后台分区补充的前端静态菜单 */
  menus?: Record<string, AuthMenuEntry[]>
}

/** 当前已注册的宿主路由资源 */
let currentRouterHost: Nullable<RouterHostOptions> = null

/**
 * 写入宿主应用注入的路由资源配置
 *
 * @param host 宿主路由资源配置
 */
export function setRouterHost(host: RouterHostOptions): void {
  currentRouterHost = host
}

/**
 * 读取宿主路由配置，调用前须先用 `setupAppRouter` 注册
 *
 * @returns 已注入的宿主路由资源配置
 */
export function getRouterHost(): RouterHostOptions {
  if (!currentRouterHost) {
    throw new Error('[路由] 尚未调用 setupAppRouter 注册宿主路由配置')
  }
  return currentRouterHost
}
