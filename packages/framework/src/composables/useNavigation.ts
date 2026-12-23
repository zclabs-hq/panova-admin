import type { LocationQueryRaw, RouteLocationRaw } from 'vue-router'
import { ROUTE_PATH } from '@panova/framework/constants'
import { getNamespace } from '@panova/framework/router/namespaces'
import { buildNamespacePath, findMenuRouteName } from '@panova/framework/router/transform'
import { useAuthStore } from '@panova/framework/stores/auth'
import { useMultiTabStore } from '@panova/framework/stores/multi-tab'
import { getPathname } from '@panova/utils/url'
import { nextTick } from 'vue'
import { isNavigationFailure, useRoute, useRouter } from 'vue-router'

/**
 * 判断路由记录里的页面是否还是懒加载函数，判断方式与 vue-router 一致：已加载的组件对象不是函数，函数式组件带 displayName
 * @param value 路由记录的默认组件
 * @returns 是懒加载函数时为 true
 */
function isLazyRouteLoader(value: unknown): value is () => Promise<unknown> {
  return typeof value === 'function' && !('displayName' in value)
}

/**
 * 常用路由导航方法
 * @returns 路由实例，以及页面跳转、关闭页签、返回和登录页导航方法
 */
export function useNavigation() {
  const router = useRouter()

  const route = useRoute()

  /** 当前登录身份，用于选择正确工作区入口 */
  const authStore = useAuthStore()

  /**
   * 当前登录身份所属的路由分区
   * @returns 登录身份对应的后台；未登录时使用租户工作区
   */
  function getActiveNamespace() {
    return authStore.activeNamespace ?? getNamespace('workspace')
  }

  /**
   * 打开新页面，并保留当前页的返回记录
   * @param to 目标路由
   * @returns 跳转结果；重复打开当前页等导航失败不抛错，原样返回失败对象
   */
  function navigateTo(to: RouteLocationRaw) {
    return router.push(to).catch((error: unknown) => {
      // 重复打开当前页或取消跳转不算错误
      if (isNavigationFailure(error))
        return error

      throw error
    })
  }

  /**
   * 提前下载页面代码，减少点击后的等待；只加载组件，不触发导航守卫
   * 失败时不处理，正式导航会按原流程报告错误
   * @param path 菜单中的页面路径，可带 query 或 hash
   */
  function preloadRoute(path: string) {
    const pathname = getPathname(path)

    const record = router.getRoutes().find(item => item.path === pathname)

    const loader = record?.components?.default

    if (isLazyRouteLoader(loader))
      void loader().catch(() => {})
  }

  /**
   * 在当前登录身份所属的路由分区内打开业务页面，自动补全分区前缀
   * 未登录时使用租户工作区
   * @param to 分区内的业务路径，不带分区前缀
   * @returns 跳转结果
   */
  function navigateInNamespace(to: string) {
    return navigateTo(buildNamespacePath(to, getActiveNamespace()))
  }

  /**
   * 当前后台是否已注册某个菜单页面，未授权或不属于本后台时没有
   * @param routeName 后端菜单的路由名，不带后台前缀
   * @returns 已注册时为 true
   */
  function hasMenuRoute(routeName: string) {
    return findMenuRouteName(value => router.hasRoute(value), routeName, getActiveNamespace()) != null
  }

  /**
   * 按后端菜单的路由名打开当前后台中的页面，例如消息的跳转动作
   * 目标路由的路径带参数时（如 `approval/:id`），同名的页面参数填入路径，其余仍作为查询参数
   * @param routeName 后端菜单的路由名，不带后台前缀
   * @param query 页面参数
   * @returns 当前后台没有这个页面（未授权或不属于本后台）时返回 false
   */
  function navigateToMenuRoute(routeName: string, query?: LocationQueryRaw) {
    // 1. 查找当前后台分区内已注册的路由名（包括我的消息等静态页面），未注册或无权限时返回 false
    const name = findMenuRouteName(value => router.hasRoute(value), routeName, getActiveNamespace())

    if (!name) {
      return false
    }

    // 2. 将路由路径声明的动态参数填入 params，其余参数保留在 query 中并跳转
    const paramKeys = new Set(
      [
        ...(router.getRoutes().find(record => record.name === name)?.path ?? '').matchAll(/:(\w+)/g),
      ].map(match => match[1]),
    )

    const params: Record<string, string> = {}

    const rest: LocationQueryRaw = {}

    for (const [key, value] of Object.entries(query ?? {})) {
      if (paramKeys.has(key) && value != null)
        params[key] = String(value)
      else
        rest[key] = value
    }
    void navigateTo({ name, params, query: rest })
    return true
  }

  /**
   * 打开新页面，并替换当前页的浏览记录
   * @param to 目标路由
   * @returns 跳转结果；导航失败不抛错，原样返回失败对象
   */
  function replaceTo(to: RouteLocationRaw) {
    return router.replace(to).catch((error: unknown) => {
      if (isNavigationFailure(error))
        return error

      throw error
    })
  }

  /**
   * 询问单个页签是否放弃修改；没有登记关闭前确认或不需要确认时直接允许
   * 后台页签先切到前台再询问，用户能看到要放弃的内容
   * @param path 要关闭或刷新的页签路径
   * @returns 允许关闭时为 true
   */
  async function confirmTabClose(path: string): Promise<boolean> {
    const tabStore = useMultiTabStore()

    const guard = tabStore.findCloseGuard(path)

    if (!guard?.shouldConfirm())
      return true

    if (tabStore.activeTabPath !== path) {
      // 缓存中的页面弹不出确认框，切换失败时不再询问
      if (await navigateTo(path))
        return false

      // 等页面从缓存中激活后再弹框
      await nextTick()
    }
    return guard.confirm()
  }

  /**
   * 依次询问要关闭或刷新的页签是否放弃修改，任一页签取消时停在该页签，后面的不再询问
   * @param paths 要关闭或刷新的页签路径
   * @returns 全部允许时为 true
   */
  async function confirmTabsClose(paths: string[]): Promise<boolean> {
    for (const path of paths) {
      // oxlint-disable-next-line no-await-in-loop -- 确认框一次只能弹一个，按顺序逐个询问
      if (!(await confirmTabClose(path)))
        return false
    }
    return true
  }

  /**
   * 关闭页签，页面登记了关闭前确认时先询问；关闭当前页签后打开 `fallback`，没有时打开来源页签、相邻页签或首页，关闭其他页签后留在原页面；固定页签和最后一个首页页签不关闭
   * @param path 页签路径，默认当前页面
   * @param fallback 关闭当前页签后要打开的页面，记录页保存后传父列表
   * @returns 跳转结果；没有切换页面时返回 undefined
   */
  async function closeTab(path: string = route.fullPath, fallback?: RouteLocationRaw) {
    const tabStore = useMultiTabStore()

    // 1. 记录确认前的当前页签并执行关闭前确认；关闭非当前页签时会先切到目标页签确认
    const originPath = tabStore.activeTabPath

    if (!(await confirmTabsClose([path])))
      return undefined

    const homePath = getActiveNamespace().defaultPath

    // 2. 从页签栏移除目标页签；若关闭的不是当前页签或目标页签被保留，则不切换页面
    const closingActive = tabStore.activeTabPath === path

    const next = tabStore.closeTab(path, homePath)

    if (!closingActive || tabStore.tabs.some(tab => tab.path === path))
      return undefined

    // 3. 按指定回退页、确认前的原页签、相邻页签、后台首页的优先级跳转
    const origin = originPath !== path && tabStore.tabs.some(tab => tab.path === originPath)
      ? originPath
      : undefined

    return navigateTo(fallback ?? origin ?? next ?? homePath)
  }

  /**
   * 返回上一页；无历史记录时跳到默认页
   *
   * @param fallback 没有浏览历史时要打开的页面
   */
  function goBack(fallback: RouteLocationRaw = getActiveNamespace().defaultPath) {
    // history.length 会把站外入口算进去，用路由自己的 back 判断本应用有没有上一页
    if (router.options.history.state.back != null) {
      router.back()
      return
    }
    router.push(fallback)
  }

  /**
   * 跳到登录页，并在 `redirect` 中记录登录后要返回的页面
   * @returns 跳转结果
   */
  function goLogin() {
    return router.push({
      path: ROUTE_PATH.LOGIN,
      state: { redirect: route.path },
    })
  }

  /**
   * 跳转首页（数据概览）
   * @returns 跳转结果
   */
  function goHome() {
    return router.push(getActiveNamespace().defaultPath)
  }

  /**
   * 判断路径是否激活
   * @param path 要对比的完整路径
   * @returns 当前路由路径是否与之完全一致
   */
  function isActive(path: string) {
    return route.path === path
  }

  return {
    router,
    route,
    navigateTo,
    preloadRoute,
    navigateInNamespace,
    hasMenuRoute,
    navigateToMenuRoute,
    replaceTo,
    confirmTabsClose,
    closeTab,
    goBack,
    goLogin,
    goHome,
    isActive,
  }
}
