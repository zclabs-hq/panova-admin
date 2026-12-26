import type { LocationQueryRaw, RouteLocationNormalized, RouteLocationRaw, Router } from 'vue-router'
import type { AppNamespace } from './namespaces'
import { ROUTE_PATH } from '@panova/framework/constants'
import { isRetryableRequestError } from '@panova/framework/service/request-error'
import { restoreRememberedSession } from '@panova/framework/service/token-refresh'
import { useAuthStore } from '@panova/framework/stores/auth'
import { useMenuStore } from '@panova/framework/stores/menu'
import { useMultiTabStore } from '@panova/framework/stores/multi-tab'
import { useRouteLoadingStore } from '@panova/framework/stores/route-loading'
import { isCancel } from 'axios'
import { isNavigationFailure, NavigationFailureType } from 'vue-router'
import { getNamespace, NAMESPACES } from './namespaces'
import { buildNamespacePath, buildPostLoginRedirect, findMenuRouteName } from './transform'

// 路由守卫负责登录校验、会话初始化、后台分区隔离和多标签同步

// 不登录也能访问的页面（登录页、403、503、404）
const whiteList = new Set<string>([
  ROUTE_PATH.LOGIN,
  ROUTE_PATH.FORBIDDEN,
  ROUTE_PATH.SERVICE_UNAVAILABLE,
  ROUTE_PATH.NOT_FOUND,
])

/**
 * 判断是否为不需要登录的页面；扫码回调页带平台段，按前缀判断
 *
 * @param path 目标路径
 * @returns 白名单页面或扫码回调页时为 true
 */
function isPublicPath(path: string): boolean {
  return whiteList.has(path) || path.startsWith(`${ROUTE_PATH.OAUTH_CALLBACK}/`)
}

/** 无需菜单匹配即可进入的公共业务入口 */
const publicEntryPaths = new Set<string>([
  '/',
  ROUTE_PATH.DASHBOARD,
  ROUTE_PATH.PROFILE,
  ROUTE_PATH.SETTING,
])

/**
 * 未登录时记录的回跳地址；消息跳转入口要保留查询参数，其余页面沿用原路径
 *
 * @param to 目标路由
 * @returns 登录后回跳的地址
 */
function loginRedirectOf(to: RouteLocationNormalized): string {
  return to.path === ROUTE_PATH.MESSAGE_LINK
    ? to.fullPath
    : to.path
}

/**
 * 把消息跳转入口换成当前后台的业务页面；当前后台没有该页面或无权访问时打开我的消息，参数一并带上，公告链接据此打开对应公告
 *
 * @param router 应用路由实例
 * @param to 消息跳转入口，`route` 为菜单路由名，其余查询参数原样传给业务页面
 * @param namespace 当前登录身份所在的后台
 * @returns 业务页面或我的消息页
 */
function toMessageLink(router: Router, to: RouteLocationNormalized, namespace: AppNamespace): RouteLocationRaw {
  const routeName = typeof to.query.route === 'string'
    ? to.query.route
    : ''

  const query: LocationQueryRaw = {}

  for (const [key, value] of Object.entries(to.query)) {
    if (key !== 'route')
      query[key] = value
  }
  if (routeName) {
    const name = findMenuRouteName(value => router.hasRoute(value), routeName, namespace)

    if (name)
      return { name, query, replace: true }
  }
  return {
    path: buildNamespacePath(ROUTE_PATH.MY_MESSAGE, namespace),
    query,
    replace: true,
  }
}

/**
 * 初始化已登录会话并返回当前后台，复用正在进行的初始化请求
 * 临时故障保留凭证并跳转 503，其余失败清理凭证，过时任务不影响新会话
 *
 * @param authStore 当前认证状态，提供登录态、初始化标记和 initAuth
 * @returns 初始化成功时返回后台路径；服务不可用时返回 503 页；失败或已退出时返回 true，留在登录页
 */
async function redirectAuthenticatedLoginVisit(
  authStore: ReturnType<typeof useAuthStore>,
): Promise<true | string> {
  // 1. 尚未初始化时拉取会话上下文，区分临时网络故障、过时取消与真实会话失效
  if (!authStore.isInitialized) {
    try {
      await authStore.initAuth()
    }
    catch (error) {
      // 请求属于已过时的身份或已被取消，不代表当前会话失败
      const isStale = isCancel(error)

      // 网络或服务器异常时进入服务不可用页，重试时从根路径重新初始化
      if (isRetryableRequestError(error)) {
        return ROUTE_PATH.SERVICE_UNAVAILABLE
      }
      if (!isStale && authStore.isLoggedIn) {
        await authStore.logout()
      }
      if (!authStore.isLoggedIn || !authStore.isInitialized) {
        return true
      }
    }
  }

  // 2. 确认登录态与初始化均有效后跳转对应后台首页，否则留在登录页
  if (!authStore.isLoggedIn || !authStore.isInitialized) {
    return true
  }

  const activeNamespace = authStore.activeNamespace ?? getNamespace('workspace')

  return buildPostLoginRedirect({ namespace: activeNamespace })
}

/**
 * 优先按路由元信息、其次按路径前缀识别所属后台
 *
 * @param path 要处理的页面路径
 * @param metaNamespace 路由元信息中声明的后台分区
 * @returns 目标路由所属的后台标识，无法判断时返回 null
 */
function getRouteNamespaceKey(path: string, metaNamespace: unknown): Nullable<string> {
  if (typeof metaNamespace === 'string')
    return metaNamespace

  return Object.values(NAMESPACES).find((namespace) => {
    return path === namespace.prefix || path.startsWith(`${namespace.prefix}/`)
  })?.key ?? null
}

/**
 * 注册全局路由守卫；跳转前处理登录、动态路由和后台分区，跳转后同步多标签页
 *
 * @param router 应用路由实例
 */
export function setupRouterGuards(router: Router) {
  // 跳转前完成鉴权、会话初始化和后台分区校验
  router.beforeEach(async (to, from) => {
    useRouteLoadingStore().beginRouteLoading(to, from)

    const authStore = useAuthStore()

    // 1. 当前标签页没有会话时，尝试用“记住我”保存的刷新令牌恢复登录
    if (!authStore.isLoggedIn) {
      await restoreRememberedSession()
    }

    // 2. 登录页、错误页和扫码回调无需登录；已登录用户访问登录页时先补齐会话再返回后台
    // 扫码回调页自己决定是登录还是绑定，已登录时也不在这里初始化会话
    if (isPublicPath(to.path)) {
      if (to.path === ROUTE_PATH.LOGIN && authStore.isLoggedIn) {
        return redirectAuthenticatedLoginVisit(authStore)
      }
      return true
    }

    // 3. 受保护页面要求登录，未登录时保存原目标并跳转登录页
    if (!authStore.isLoggedIn) {
      return {
        path: ROUTE_PATH.LOGIN,
        state: {
          redirect: loginRedirectOf(to),
        },
      }
    }

    // 4. 已登录但尚未初始化时，读取用户与权限菜单并注册动态路由，完成后重新进入目标页
    if (!authStore.isInitialized) {
      try {
        await authStore.initAuth()
        // 初始化完成后重新进入当前目标，此时动态路由已经注册
        return to.fullPath
      }
      catch (error) {
        if (isCancel(error)) {
          if (!authStore.isLoggedIn) {
            return {
              path: ROUTE_PATH.LOGIN,
              state: {
                redirect: loginRedirectOf(to),
              },
            }
          }
          if (authStore.isInitialized) {
            return to.fullPath
          }
          return false
        }
        // 网络中断、超时或服务器 5xx 不代表登录已失效，保留凭证并转到 503 页等待重试
        // 记录带查询参数的完整地址，重试后回到原来的页面状态
        if (isRetryableRequestError(error)) {
          return {
            path: ROUTE_PATH.SERVICE_UNAVAILABLE,
            state: { redirect: to.fullPath },
          }
        }
        // 当前身份的真实初始化失败才清会话；旧任务的过时错误不能注销新会话
        await authStore.logout()
        return {
          path: ROUTE_PATH.LOGIN,
          state: {
            redirect: loginRedirectOf(to),
          },
        }
      }
    }

    // 5. 按当前身份选择后台入口，处理消息链接和公共入口，再检查后台分区与页面权限
    // 分区未设置时使用租户工作区入口
    const activeNamespace = authStore.activeNamespace ?? getNamespace('workspace')

    // 邮件中的链接只带菜单路由名，按当前身份所在后台换成业务页面
    if (to.path === ROUTE_PATH.MESSAGE_LINK) {
      return toMessageLink(router, to, activeNamespace)
    }

    // 公共入口只负责分流，再按当前身份打开对应后台页面
    if (publicEntryPaths.has(to.path)) {
      return buildPostLoginRedirect({ redirect: to.fullPath, namespace: activeNamespace })
    }

    // 目标页若属于某个后台分区，必须与当前登录身份一致，否则 403
    const routeNamespaceKey = getRouteNamespaceKey(to.path, to.meta.namespace)

    if (routeNamespaceKey && routeNamespaceKey !== activeNamespace.key) {
      return ROUTE_PATH.FORBIDDEN
    }

    // 不走菜单的静态页按声明的按钮权限拦截
    if (to.meta.permission && !authStore.hasPerm(to.meta.permission)) {
      return ROUTE_PATH.FORBIDDEN
    }

    return true
  })

  // 只有确认进入的路由才更新正式页签；失败或取消时保留原页面与缓存
  router.afterEach((to, from, failure) => {
    if (!failure) {
      useMultiTabStore().addTab(to, from)
      useMenuStore().recordVisit(to.path)
    }

    // 身份切换后的导航完成，页面已按新身份解析；重复导航说明目标是未被替换的静态页，同样可以重新渲染
    if (!failure || isNavigationFailure(failure, NavigationFailureType.duplicated))
      useAuthStore().resumePageOutlet()

    // 点击当前页面会取消尚未完成的导航，但不会进入 beforeEach
    useRouteLoadingStore().finishRouteLoading(isNavigationFailure(failure, NavigationFailureType.duplicated)
      ? undefined
      : to)
  })

  // 页面模块加载失败时撤回加载状态，保留路由默认的错误日志
  router.onError((error, to) => {
    useRouteLoadingStore().finishRouteLoading(to)
    console.error(error)
  })
}
