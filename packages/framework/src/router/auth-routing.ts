import type { RouteRecordRaw } from 'vue-router'
import type { AppNamespace } from './namespaces'
import router from './index'
import { getNamespace } from './namespaces'
import { createStaticPages } from './routes'

/**
 * 登录后路由注册工具
 * 同名路由不重复注册；请求的布局不存在时改用工作区布局；auth store 只负责按顺序加载和清理身份状态
 */

/**
 * 使用已注册的后台布局，缺失时回到工作区布局
 * @param namespace 准备选择的路由命名空间
 */
export function selectRouteNamespace(namespace: AppNamespace): AppNamespace {
  if (router.hasRoute(namespace.layoutName)) {
    return namespace
  }

  const workspace = getNamespace('workspace')

  console.warn(`[路由] 动态布局 ${namespace.layoutName} 不存在，改用 ${workspace.layoutName}`)
  return workspace
}

/**
 * 将权限路由加入后台布局，同名路由不重复注册
 * @param namespace 目标身份使用的路由命名空间
 * @param route 要加入后台布局的路由
 */
export function addAuthRoute(namespace: AppNamespace, route: RouteRecordRaw): Nullable<() => void> {
  if (route.name && router.hasRoute(route.name)) {
    return null
  }
  return router.addRoute(namespace.layoutName, route)
}

/**
 * 注册当前后台分区的登录后静态页（个人中心、系统设置、我的消息等），并返回路由移除方法
 * @param namespace 认证初始化后需要进入的命名空间
 */
export function addAuthStaticPages(namespace: AppNamespace): Array<() => void> {
  // 路径已存在时跳过，避免不同身份初始化后留下重复静态页
  return createStaticPages(namespace)
    .filter(route => !router.getRoutes().some(record => record.path === `${namespace.prefix}/${route.path}`))
    .map(route => addAuthRoute(namespace, route))
    .filter((remove): remove is () => void => typeof remove === 'function')
}
