import type { RouteRecordRaw } from 'vue-router'
import { ROUTE_NAME, ROUTE_PATH } from '@panova/framework/constants'
import { WORKSPACE_TYPE } from '@panova/framework/enums'
import { getRouterHost } from './host'

// 平台后台和租户工作区的分区配置：路径前缀、布局、视图目录和身份匹配

type NamespaceLayoutView = NonNullable<RouteRecordRaw['component']>

/** 一个后台命名空间的路径前缀、布局和默认页面 */
export interface AppNamespace {
  /** 路由分区的唯一标识，会写入 `route.meta.namespace` */
  key: string
  /** 路径前缀，例如 `/workspace/system/user` */
  prefix: string
  /** 动态页面路由要添加到哪个布局路由，填写该路由的名称 */
  layoutName: string
  /** 这个路由分区使用的布局组件 */
  layoutView: NamespaceLayoutView
  /** 页面文件所在目录，对应宿主或插件 `views/` 下的路由分区目录 */
  viewRoot: string
  /** 根据后端返回的 `contextType` 判断当前登录身份是否属于这个路由分区 */
  match: (contextType: WORKSPACE_TYPE) => boolean
  /** 进入这个路由分区时默认打开的页面 */
  defaultPath: string
}

/** 平台与租户工作区的路由前缀和视图根目录 */
export const NAMESPACES = {
  platform: {
    key: 'platform',
    prefix: '/platform',
    layoutName: ROUTE_NAME.PLATFORM_LAYOUT,
    layoutView: () => getRouterHost().layouts.platform(),
    viewRoot: '(platform)',
    match: contextType => contextType === WORKSPACE_TYPE.PLATFORM,
    // 登录平台后台后直接打开数据概览，避免停在没有内容的布局页
    defaultPath: `/platform${ROUTE_PATH.DASHBOARD}`,
  },
  workspace: {
    key: 'workspace',
    prefix: '/workspace',
    layoutName: ROUTE_NAME.WORKSPACE_LAYOUT,
    layoutView: () => getRouterHost().layouts.workspace(),
    viewRoot: '(workspace)',
    match: contextType => contextType === WORKSPACE_TYPE.TENANT,
    defaultPath: `/workspace${ROUTE_PATH.DASHBOARD}`,
  },
} satisfies Record<string, AppNamespace>

/** 后台命名空间的键 */
type NamespaceKey = keyof typeof NAMESPACES

/**
 * 根据当前登录身份找到对应的路由分区；未登录或信息不完整时返回 `null`
 *
 * @param contextType 当前用户的登录身份类型
 * @returns 当前身份对应的后台配置；无法判断时返回 null
 */
export function matchNamespace(contextType: Nullish<WORKSPACE_TYPE>): Nullable<AppNamespace> {
  if (!contextType)
    return null

  return Object.values(NAMESPACES).find(namespace => namespace.match(contextType)) ?? null
}

/**
 * 读取统一维护的路由分区配置，避免各处重复填写 `prefix` 和 `layoutName`
 *
 * @param key 后台标识，例如 `platform` 或 `workspace`
 * @returns 指定后台的完整路由配置
 */
export function getNamespace(key: NamespaceKey): AppNamespace {
  return NAMESPACES[key]
}
