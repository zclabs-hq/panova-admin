/** 路由路径常量，给导航和路由守卫用，避免散落字面量 */
export const ROUTE_PATH = Object.freeze({
  /** 登录页 */
  LOGIN: '/login',
  /** 登录后默认打开的页面 */
  DASHBOARD: '/dashboard',
  /** 个人中心 */
  PROFILE: '/profile',
  /** 系统设置 */
  SETTING: '/setting',
  /** 我的消息，不带后台前缀 */
  MY_MESSAGE: '/message',
  /** 我的任务，不带后台前缀 */
  MY_TASK: '/task',
  /** 邮件等站外消息的跳转入口，登录后按菜单路由名打开业务页面 */
  MESSAGE_LINK: '/message-link',
  /** 404 */
  NOT_FOUND: '/404',
  /** 无权限 */
  FORBIDDEN: '/403',
  /** 网络或服务暂不可用时进入，保留登录状态等待重试 */
  SERVICE_UNAVAILABLE: '/503',
  /** 扫码平台回调页，后接平台段，与后台登记的回调地址一致 */
  OAUTH_CALLBACK: '/auth/callback',
})

/** 路由 name 常量，和 path 分开维护，供 addRoute / 动态路由匹配 */
export const ROUTE_NAME = Object.freeze({
  /** 登录页路由名 */
  LOGIN: 'Login',
  /** 403 页路由名 */
  FORBIDDEN: 'Forbidden',
  /** 404 页路由名 */
  NOT_FOUND: 'NotFound',
  /** 503 页路由名 */
  SERVICE_UNAVAILABLE: 'ServiceUnavailable',
  /** 扫码平台回调页路由名 */
  OAUTH_CALLBACK: 'OAuthCallback',
  /** 平台工作区 layout */
  PLATFORM_LAYOUT: 'PlatformLayout',
  /** 租户工作区 layout */
  WORKSPACE_LAYOUT: 'WorkspaceLayout',
})

/** 查看和处理我的消息、公告的按钮权限，挂在个人中心下，默认授予普通用户角色 */
export const MY_MESSAGE_PERMISSION = 'sys:user:me:message'

/** 「我的任务」的查看和操作权限，归属个人中心，默认授予普通用户角色 */
export const MY_TASK_PERMISSION = 'sys:user:me:task'

/** 向固定外部地址发送消息的权限，手动发送和模板测试共用 */
export const MESSAGE_SEND_EXTERNAL_PERMISSION = 'sys:message-record:send-external'

/**
 * 分配类下拉、树选择等场景一次性拉取全部选项时使用的页大小
 * 后端没有专门的不分页接口，这里用一个足够大的值近似取全量
 */
export const FETCH_ALL_PAGE_SIZE = 999

export { LOG_RANGE_MAX_DAYS, LOG_RANGE_PRESET_KEYS, OPERATION_LOG_PATH_SEGMENT, OPERATION_LOG_ROUTE_SUFFIX, OPERATION_LOG_SELECTED_QUERY } from './log'
export { DEFAULT_PAGINATION, SERVER_PAGE_SIZES } from './pagination'
export { STORAGE_KEY } from './storage'
export * from './table-key'
export * from './theme'
export { DAY_MS, HOUR_MS, MINUTE_MS, MINUTES_PER_DAY, SEARCH_DEBOUNCE_MAX_WAIT_MS, SEARCH_DEBOUNCE_MS } from './timing'
