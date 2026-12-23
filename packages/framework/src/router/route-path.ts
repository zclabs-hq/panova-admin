import type { AppNamespace } from './namespaces'
import { ROUTE_PATH } from '@panova/framework/constants'
import { getPathname } from '@panova/utils/url'
import { upperFirst } from 'es-toolkit'

/** 登录后安全跳转参数 */
export interface PostLoginRedirectOptions {
  /** 登录前记录的回跳地址 */
  redirect?: Nullable<string>
  /** 当前登录身份所在的后台分区 */
  namespace: AppNamespace
}

/**
 * 统一路径格式：补前导斜杠、去尾部斜杠
 *
 * @param path 待整理的路径
 * @returns 整理后的路径，根路径保留为 `/`
 */
export function normalizeRoutePath(path: string): string {
  const trimmed = path.trim()

  const withLeadingSlash = trimmed.startsWith('/')
    ? trimmed
    : `/${trimmed}`

  return withLeadingSlash.replace(/\/+$/, '') || '/'
}

/**
 * 拆分 URL path 和 query/hash 后缀，方便路径判断时保留原始跳转参数
 *
 * @param path 待拆分的跳转路径
 * @returns 处理后的 pathname 和未改动的 query/hash；路径不以 `/` 开头时返回 null
 */
export function readPathParts(path: string): Nullable<{ pathname: string, suffix: string }> {
  if (!path.startsWith('/'))
    return null

  const pathname = getPathname(path)

  if (!pathname)
    return null

  return {
    pathname: normalizeRoutePath(pathname),
    suffix: path.slice(pathname.length),
  }
}

/**
 * 只读取 URL 中的 pathname；相对路径不作为可回跳的后台路径
 *
 * @param path 待解析的跳转路径
 * @returns 整理后的 pathname；不以 `/` 开头时返回 null
 */
export function readPathname(path: string): Nullable<string> {
  return readPathParts(path)?.pathname ?? null
}

/**
 * 把业务路径补成分区内完整路径；已经带分区前缀时保持原样
 *
 * @param path 业务路径，可能已带分区前缀
 * @param prefix 后台分区路径前缀，如 `/workspace`
 * @returns 带分区前缀的完整路径，重复拼接会被规避
 */
export function toNamespacedPath(path: string, prefix: string): string {
  const routePath = normalizeRoutePath(path)

  const routePrefix = normalizeRoutePath(prefix)

  // 后端可能直接返回 `/workspace/system/user`
  // 已带当前后台前缀时直接保留，避免重复拼成 `/workspace/workspace/...`
  if (routePath === routePrefix || routePath.startsWith(`${routePrefix}/`))
    return routePath

  if (routePath === '/')
    return routePrefix

  return `${routePrefix}${routePath}`
}

/**
 * 给业务页面路径加上当前后台的路径前缀
 *
 * @param path 业务页面路径，如 `/system/user`
 * @param namespace 当前后台分区，提供路径前缀
 * @returns 带分区前缀的完整路径
 */
export function buildNamespacePath(path: string, namespace: AppNamespace): string {
  return toNamespacedPath(path, namespace.prefix)
}

/**
 * 公共入口只表达意图，真正路径由当前登录身份所在的后台分区决定
 *
 * @param pathname 已去掉 query/hash 的路径
 * @param namespace 当前后台分区
 * @returns 不属于公共入口时返回 null
 */
export function getNamespaceEntryTarget(pathname: string, namespace: AppNamespace): Nullable<string> {
  if (pathname === ROUTE_PATH.DASHBOARD)
    return namespace.defaultPath

  if (pathname === ROUTE_PATH.PROFILE)
    return buildNamespacePath(ROUTE_PATH.PROFILE, namespace)

  if (pathname === ROUTE_PATH.SETTING)
    return buildNamespacePath(ROUTE_PATH.SETTING, namespace)

  return null
}

/**
 * 把 `/profile?tab=x` 这类公共入口转换成当前后台分区下的真实路径，并保留 query/hash
 *
 * @param path 待解析的跳转路径
 * @param namespace 当前后台分区
 * @returns 不属于公共入口时返回 null，由调用方继续走常规分区判断
 */
export function buildNamespaceEntryPath(path: string, namespace: AppNamespace): Nullable<string> {
  const parts = readPathParts(path)

  if (!parts)
    return null

  const target = getNamespaceEntryTarget(parts.pathname, namespace)

  return target
    ? `${target}${parts.suffix}`
    : null
}

/**
 * 判断完整跳转路径是否落在当前后台分区内；query/hash 不参与分区判断
 *
 * @param path 以 `/` 开头的完整跳转路径
 * @param namespace 当前后台分区
 * @returns 路径落在当前分区前缀下时为 true
 */
export function isPathInNamespace(path: string, namespace: AppNamespace): boolean {
  const routePath = readPathname(path)

  if (!routePath)
    return false

  const routePrefix = normalizeRoutePath(namespace.prefix)

  return routePath === routePrefix || routePath.startsWith(`${routePrefix}/`)
}

/**
 * 登录后只允许跳到当前后台中的 `redirect` 地址，否则打开当前后台首页
 *
 * @param options 登录前记录的回跳地址与当前登录身份所在的后台分区
 * @param options.redirect 登录前记录的回跳地址
 * @param options.namespace 当前登录身份所在的后台分区
 * @returns 校验后的安全跳转路径；回跳地址不在当前后台内时返回后台首页
 */
export function buildPostLoginRedirect({ redirect, namespace }: PostLoginRedirectOptions): string {
  const trimmedRedirect = redirect?.trim()

  if (!trimmedRedirect)
    return namespace.defaultPath

  // 消息跳转入口由路由守卫按当前后台换成业务页面，原样保留查询参数
  if (trimmedRedirect === ROUTE_PATH.MESSAGE_LINK || trimmedRedirect.startsWith(`${ROUTE_PATH.MESSAGE_LINK}?`))
    return trimmedRedirect

  const namespacedEntryPath = buildNamespaceEntryPath(trimmedRedirect, namespace)

  if (namespacedEntryPath)
    return namespacedEntryPath

  return isPathInNamespace(trimmedRedirect, namespace)
    ? trimmedRedirect
    : namespace.defaultPath
}

/**
 * 把完整页面路径转成相对于父路由的子路径
 *
 * @param full 已带分区前缀的完整页面路径
 * @param parent 父路由的完整路径，为空表示顶层路由
 * @returns 相对父路由的子路径；如果不属于该父路由，则保持原路径不变
 */
export function toChildPath(full: string, parent: string): string {
  if (!parent)
    return full.replace(/^\//, '')

  const prefix = `${parent}/`

  return full.startsWith(prefix)
    ? full.slice(prefix.length)
    : full
}

/**
 * 给后端路由名加后台分区前缀，避免平台和租户菜单使用同名路由时互相冲突
 *
 * @param routeName 后端菜单的路由名
 * @param namespace 当前后台分区
 * @returns 带分区前缀的路由名，如 `Platform-user`
 */
export function toNamespacedRouteName(routeName: string, namespace: AppNamespace): string {
  return `${upperFirst(namespace.key)}-${routeName}`
}

/**
 * 查找菜单路由名在当前后台已注册的路由：先找菜单生成的动态路由，再找我的消息、个人中心等静态页面
 *
 * @param hasRoute 判断路由名是否已注册
 * @param routeName 菜单路由名，静态页面为 Message、Profile 等
 * @param namespace 当前后台分区
 * @returns 已注册的路由名，没有时为 null
 */
export function findMenuRouteName(
  hasRoute: (name: string) => boolean,
  routeName: string,
  namespace: AppNamespace,
): Nullable<string> {
  const dynamicName = toNamespacedRouteName(routeName, namespace)

  if (hasRoute(dynamicName))
    return dynamicName

  const staticName = `${upperFirst(namespace.key)}${routeName}`

  return hasRoute(staticName)
    ? staticName
    : null
}

/**
 * 按相对父目录写法补全后端菜单路径，得到加分区前缀之前的源路径
 *
 * @param path 后端菜单的 routePath；绝对路径不会被修改
 * @param parent 父目录路径，相对路径基于它拼接
 * @returns 加分区前缀之前的完整源路径
 */
export function buildSourcePath(path: string, parent: string): string {
  if (path.startsWith('/') || !parent)
    return path

  return `${normalizeRoutePath(parent)}/${path.replace(/^\/+/, '')}`
}
