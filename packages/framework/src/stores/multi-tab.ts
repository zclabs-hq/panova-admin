import type { MultiTabAuthScope } from '@panova/framework/stores/multi-tab-scope'
import type { RouteLocationNormalizedLoaded } from 'vue-router'
import { ROUTE_NAME, STORAGE_KEY } from '@panova/framework/constants'
import { storage } from '@panova/framework/lib/storage'
import {
  buildMultiTabPersistedSnapshot,
  decideMultiTabReconcile,
  parseMultiTabPersistedSnapshot,
} from '@panova/framework/stores/multi-tab-scope'
import { useRouteLoadingStore } from '@panova/framework/stores/route-loading'
import { isObject } from '@panova/utils/object'
import { getPathname } from '@panova/utils/url'
import { useEventListener, watchDebounced } from '@vueuse/core'
import { uniq } from 'es-toolkit'
import { defineStore } from 'pinia'
import { computed, nextTick, ref } from 'vue'

/** 多标签页记录 */
export interface MultiTabEntry {
  path: string
  /** 路由名称，`KeepAlive` 通过它找到要缓存的组件 */
  name: string
  /** 当前页面从父级到子级、需要缓存的组件名称 */
  cacheNames?: string[]
  title: string
  icon?: string
  /** 固定后不可关闭，也不会被批量关闭清掉 */
  pinned: boolean
  keepAlive: boolean
  /** 打开本页签时所在页签的路径，不含查询参数和锚点；直接打开的页签没有 */
  openerPath?: string
}

/** 右键菜单里的批量关闭范围 */
export type CloseRange = 'left' | 'right' | 'other'

/** 页面登记的关闭前确认，关闭或刷新所在页签前调用 */
export interface TabCloseGuard {
  /** 是否需要确认，通常是有未保存的修改；页面在后台时也会调用 */
  shouldConfirm: () => boolean
  /**
   * 询问用户是否放弃修改，调用前页签已切到前台
   *
   * @returns 允许关闭时为 true
   */
  confirm: () => Promise<boolean>
}

/** 不显示在多标签栏中的页面 */
const SKIP_NAMES: Set<string> = new Set([
  ROUTE_NAME.NOT_FOUND,
  ROUTE_NAME.FORBIDDEN,
  ROUTE_NAME.SERVICE_UNAVAILABLE,
  ROUTE_NAME.LOGIN,
  ROUTE_NAME.OAUTH_CALLBACK,
  ROUTE_NAME.PLATFORM_LAYOUT,
  ROUTE_NAME.WORKSPACE_LAYOUT,
])

/**
 * 将固定标签页排在前面，同时保持两组内部的原有顺序
 * @param list 准备整理固定页签顺序的页签列表
 */
function pinFirst(list: MultiTabEntry[]): MultiTabEntry[] {
  const pinned = list.filter(t => t.pinned)

  const rest = list.filter(t => !t.pinned)

  return [
    ...pinned,
    ...rest,
  ]
}

/**
 * 判断给定路径是否就是当前后台首页（忽略 query / hash）
 *
 * @param path 要处理的页面路径
 * @param homePath 当前后台的首页路径
 * @returns 指向当前后台首页时返回 true
 */
function isHomeTabPath(path: string, homePath: string): boolean {
  return getPathname(path) === getPathname(homePath)
}

/**
 * 校验页签条目的路径、名称和显示配置
 * @param value 需要验证是否为页签对象的未知输入
 */
function isMultiTabEntry(value: unknown): value is MultiTabEntry {
  if (!isObject(value))
    return false

  return typeof value.path === 'string'
    && typeof value.name === 'string'
    && typeof value.title === 'string'
    && typeof value.pinned === 'boolean'
    && typeof value.keepAlive === 'boolean'
}

/** 管理多标签页、当前页面和 `KeepAlive` 缓存 */
export const useMultiTabStore = defineStore('multi-tab', () => {
  /** 已打开的页签；登录身份确认后才从本地恢复，避免显示其他用户或租户的页签 */
  const tabs = ref<MultiTabEntry[]>([])

  /**
   * 页签所属的用户、工作区和租户
   * 为空时暂停写入本地存储，避免退出登录时用空列表覆盖可恢复的页签
   */
  const boundScope = ref<Nullable<MultiTabAuthScope>>(null)

  /** 当前选中的页签路径，不保存到本地 */
  const activeTabPath = ref('')

  /** 跟踪尚未完成的页面跳转 */
  const routeLoadingStore = useRouteLoadingStore()

  /**
   * 需要在标签栏显示加载反馈的目标路由；不进入正式页签、持久化或组件缓存
   * 跨后台导航和不显示页签的页面只显示页面加载遮罩
   */
  const pendingRoute = computed(() => {
    const navigation = routeLoadingStore.pendingNavigation

    if (!navigation || !boundScope.value)
      return null

    const to = navigation.to

    if (!to.name || SKIP_NAMES.has(String(to.name)) || to.meta.namespace !== navigation.from.meta.namespace)
      return null
    return to
  })

  /** 目标页面已打开时对应的正式页签；同页不同 query/hash 仍视为同一页签 */
  const pendingExistingTab = computed(() => {
    if (!pendingRoute.value)
      return null

    const pathname = getPathname(pendingRoute.value.fullPath)

    return tabs.value.find(tab => getPathname(tab.path) === pathname) ?? null
  })

  /** 正在打开的页签路径；已有页签沿用它保存的 query 和 hash */
  const pendingTabPath = computed(() => pendingExistingTab.value?.path ?? pendingRoute.value?.fullPath ?? null)

  /** 目标页面尚未打开时追加的临时页签 */
  const pendingNewTab = computed<Nullable<MultiTabEntry>>(() => {
    const to = pendingRoute.value

    if (!to || pendingExistingTab.value)
      return null
    return {
      path: to.fullPath,
      name: String(to.name),
      title: String(to.meta.title ?? to.name),
      icon: typeof to.meta.icon === 'string'
        ? to.meta.icon
        : undefined,
      pinned: false,
      keepAlive: false,
    }
  })

  /** 临时激活只影响显示，失败或取消后仍使用原来的正式激活页签 */
  const displayActiveTabPath = computed(() => pendingTabPath.value ?? activeTabPath.value)

  /** 写入当前绑定的页签快照到本地存储 */
  function persistTabs() {
    if (!boundScope.value)
      return
    storage.local.set(STORAGE_KEY.MULTI_TAB, { scope: boundScope.value, tabs: tabs.value })
  }

  // 只有确认页签所属身份后才保存，退出登录时清空内存不会覆盖本地快照；防抖合并连续页签变更，关闭页面前补一次同步写入
  watchDebounced(tabs, persistTabs, { deep: true, debounce: 200, maxWait: 1000 })
  useEventListener('pagehide', persistTabs)

  /** 刷新时暂不允许缓存的组件名 */
  const refreshingNames = ref<Set<string>>(new Set())

  /** 按不含查询参数和锚点的路径保存刷新计数，页面出口用它组成 key，计数变化后重建页面 */
  const refreshKeys = ref<Record<string, number>>({})

  /** 页面在页签建立前设置的标题，建立页签时取用，不写入本地存储 */
  const pendingTitles = new Map<string, string>()

  /** 按不含查询参数和锚点的路径登记的关闭前确认，随页面卸载注销，不写入本地存储 */
  const closeGuards = new Map<string, TabCloseGuard>()

  /** 当前仍允许 KeepAlive 缓存的组件名称 */
  const cachedNames = computed(() =>
    uniq(
      tabs.value
        .filter(t => t.keepAlive && !refreshingNames.value.has(t.name))
        .flatMap(t => t.cacheNames?.length
          ? t.cacheNames
          : [t.name])
        .filter(name => !refreshingNames.value.has(name)),
    ),
  )

  /**
   * 清空当前激活页签及刷新标记，防止状态跨身份残留
   */
  function clearRuntimeState() {
    activeTabPath.value = ''
    refreshingNames.value = new Set()
    refreshKeys.value = {}
    pendingTitles.clear()
  }

  /**
   * 判断已有页签是否正在打开
   * @param path 已有页签路径
   */
  function isTabPending(path: string): boolean {
    return path === pendingTabPath.value
  }

  /**
   * 将当前路由同步到标签页列表
   *
   * @param route 当前页面路由
   * @param from 跳转前的页面路由，新建页签时记为来源
   */
  function addTab(route: RouteLocationNormalizedLoaded, from: RouteLocationNormalizedLoaded) {
    // 1. 跳过不显示页签的路由，其余路由先更新当前选中的路径
    if (!route.name || SKIP_NAMES.has(String(route.name)))
      return

    const path = route.fullPath

    activeTabPath.value = path

    // 同一路径复用已有页签，只更新查询参数和锚点，重新打开时使用最近一次的地址
    const existing = tabs.value.find(
      tab => getPathname(tab.path) === getPathname(path),
    )

    const cacheNames = route.matched
      .map(record => record.name)
      .filter(name => name && !SKIP_NAMES.has(String(name)))
      .map(String)

    // 2. 已有页签只更新地址、缓存设置和图标，保留页面自行设置的标题
    if (existing) {
      existing.path = path
      existing.keepAlive = !!route.meta?.keepAlive
      existing.cacheNames = cacheNames

      const icon = route.meta?.icon

      if (typeof icon === 'string' && icon.length > 0)
        existing.icon = icon
      return
    }

    // 3. 新增页签时优先采用页面提前设置的标题，没有时使用路由标题
    const pathname = getPathname(path)

    const pendingTitle = pendingTitles.get(pathname)

    pendingTitles.delete(pathname)

    tabs.value.push({
      path,
      name: String(route.name),
      title: pendingTitle ?? String(route.meta?.title ?? route.name),
      icon: route.meta?.icon,
      pinned: false,
      keepAlive: !!route.meta?.keepAlive,
      cacheNames,
      openerPath: from.name && !SKIP_NAMES.has(String(from.name))
        ? from.path
        : undefined,
    })
  }

  /**
   * 更新页签标题；记录页读取详情后，用记录标题替换从列表页继承的标题
   * 按不含查询参数和锚点的路径匹配；页签尚未建立时先记下，建立时取用
   *
   * @param path 页签路径，可带查询参数和锚点
   * @param title 新标题，可以是 i18n key 或原文
   */
  function setTabTitle(path: string, title: string) {
    const pathname = getPathname(path)

    const tab = tabs.value.find(t => getPathname(t.path) === pathname)

    if (tab) {
      tab.title = title
      return
    }
    pendingTitles.set(pathname, title)
  }

  /**
   * 登记页签的关闭前确认，同一路径只保留最后一次登记
   *
   * @param path 页签路径，可带查询参数和锚点
   * @param guard 关闭前确认
   * @returns 注销函数；路径已被新登记覆盖时不做处理
   */
  function registerCloseGuard(path: string, guard: TabCloseGuard): () => void {
    const pathname = getPathname(path)

    closeGuards.set(pathname, guard)
    return () => {
      if (closeGuards.get(pathname) === guard)
        closeGuards.delete(pathname)
    }
  }

  /**
   * 取页签登记的关闭前确认
   *
   * @param path 页签路径，可带查询参数和锚点
   */
  function findCloseGuard(path: string): TabCloseGuard | undefined {
    return closeGuards.get(getPathname(path))
  }

  /**
   * 刷新目标标签页，先清理同名组件缓存，再增加路径刷新计数并恢复缓存名单
   *
   * @param path 要刷新的标签页路径
   */
  async function refreshTab(path: string) {
    const tab = tabs.value.find(t => t.path === path)

    if (!tab)
      return

    const cacheNames = tab.cacheNames?.length
      ? tab.cacheNames
      : [tab.name]

    // 与 `RouterView` 的 key 一致的路径
    const pathname = getPathname(path)

    // 1. 暂停相关组件的缓存，并更新目标路径的刷新计数
    cacheNames.forEach(name => refreshingNames.value.add(name))
    refreshingNames.value = new Set(refreshingNames.value)
    refreshKeys.value[pathname] = (refreshKeys.value[pathname] ?? 0) + 1

    // 2. 等本轮页面更新完成，再允许缓存这些组件
    await nextTick()
    cacheNames.forEach(name => refreshingNames.value.delete(name))
    refreshingNames.value = new Set(refreshingNames.value)
  }

  /**
   * 固定标签移到固定组末尾，取消固定时移到普通组开头
   *
   * @param path 要处理的页面路径
   */
  function togglePin(path: string) {
    const idx = tabs.value.findIndex(t => t.path === path)

    if (idx === -1)
      return

    const tab = tabs.value[idx]

    if (!tab)
      return
    tab.pinned = !tab.pinned
    tabs.value.splice(idx, 1)

    const lastPinnedIdx = tabs.value.findLastIndex(t => t.pinned)

    tabs.value.splice(lastPinnedIdx + 1, 0, tab)
  }

  /**
   * 关闭标签页，关闭当前页时返回跳转路径，最后一页为首页时不允许关闭
   *
   * @param path 要关闭的标签页路径
   * @param homePath 当前登录后台首页，由调用方按 `activeNamespace.defaultPath` 传入
   * 这样 store 不需要依赖 auth
   * @returns 关闭当前页后的跳转路径；未关闭或关闭非当前页时返回 null
   */
  function closeTab(path: string, homePath: string): Nullable<string> {
    // 1. 跳过不存在或固定页签，仅剩单页签时保留首页或关闭非首页并回到首页
    const idx = tabs.value.findIndex(t => t.path === path)

    const tab = idx === -1
      ? undefined
      : tabs.value[idx]

    if (!tab || tab.pinned)
      return null

    // 只剩首页时保留；只剩其他页面时关闭它，由调用方导航到首页
    if (tabs.value.length === 1) {
      if (isHomeTabPath(path, homePath))
        return null

      tabs.value.splice(idx, 1)
      activeTabPath.value = homePath
      return homePath
    }

    // 2. 移除目标页签，关闭非当前页签时不触发路由跳转
    const isActive = activeTabPath.value === path

    tabs.value.splice(idx, 1)
    if (!isActive)
      return null

    // 3. 关闭当前页签后按“来源页签 → 右侧 → 左侧 → 后台首页”确定下一个激活页签
    const opener = tabs.value.find(t => getPathname(t.path) === tab.openerPath)

    const next = opener ?? tabs.value[idx] ?? tabs.value[idx - 1]

    if (next) {
      activeTabPath.value = next.path
      return next.path
    }

    // 关闭后若列表意外为空，回到当前后台首页
    activeTabPath.value = homePath
    return homePath
  }

  /**
   * 按范围找出会被关闭的普通标签页，固定标签不计入
   *
   * @param path 批量关闭的边界页签路径
   * @param range 要关闭的标签页范围
   * @returns 会被关闭的页签路径，按标签栏顺序
   */
  function findRangeClosePaths(path: string, range: CloseRange): string[] {
    const idx = tabs.value.findIndex(t => t.path === path)

    if (idx === -1)
      return []
    return tabs.value
      .filter((t, i) => {
        if (t.pinned)
          return false
        if (range === 'left')
          return i < idx
        if (range === 'right')
          return i > idx
        return t.path !== path
      })
      .map(t => t.path)
  }

  /**
   * 按范围关闭普通标签页，固定标签始终保留
   *
   * @param path 要处理的页面路径
   * @param range 要关闭的标签页范围
   */
  function closeTabsByRange(path: string, range: CloseRange) {
    if (!tabs.value.some(t => t.path === path))
      return

    const closing = new Set(findRangeClosePaths(path, range))

    tabs.value = tabs.value.filter(t => !closing.has(t.path))
    activeTabPath.value = path
  }

  /**
   * 找出“关闭全部”会关闭的标签页，与 `closeAllTabs` 的保留规则一致
   *
   * @param homePath 当前登录后台首页
   * @returns 会被关闭的页签路径，按标签栏顺序
   */
  function findAllClosePaths(homePath: string): string[] {
    // 有固定页签时首页也会关闭，否则保留已打开的首页
    const keepHome = !tabs.value.some(t => t.pinned)

    return tabs.value
      .filter(t => !t.pinned && !(keepHome && isHomeTabPath(t.path, homePath)))
      .map(t => t.path)
  }

  /** 取消所有标签页的固定状态 */
  function unpinAllTabs() {
    tabs.value.forEach(t => (t.pinned = false))
  }

  /**
   * 关闭普通标签页，优先保留当前固定页，其次最后一个固定页，再回到首页
   *
   * @param homePath 当前登录后台首页，由调用方按 `activeNamespace.defaultPath` 传入
   * @returns 保留的固定页签或首页路径，供调用方完成跳转
   */
  function closeAllTabs(homePath: string): Nullable<string> {
    const pinnedTabs = tabs.value.filter(t => t.pinned)

    if (pinnedTabs.length > 0) {
      tabs.value = pinnedTabs

      const activePinned = pinnedTabs.find(t => t.path === activeTabPath.value)

      const next = activePinned ?? pinnedTabs.at(-1)

      if (next) {
        activeTabPath.value = next.path
        return next.path
      }
    }

    // 没有固定页签时，优先保留已打开的首页
    const existingHomeTab = tabs.value.find(t => isHomeTabPath(t.path, homePath))

    if (existingHomeTab) {
      tabs.value = [existingHomeTab]
      activeTabPath.value = existingHomeTab.path
      return existingHomeTab.path
    }

    // 当前列表里没有首页时清空，由路由导航 + addTab 重建首页标签
    tabs.value = []
    activeTabPath.value = homePath
    return homePath
  }

  /**
   * 修正拖拽顺序，固定标签始终排在普通标签前
   *
   * @param next 拖动结束后的标签页顺序
   */
  function reorderTabs(next: MultiTabEntry[]) {
    tabs.value = pinFirst(next)
  }

  /**
   * 清空内存中的页签、缓存名单、选中状态和刷新标记，保留本地快照
   * 退出登录或会话失效时使用，同一用户以相同工作区和租户身份登录后可恢复页签
   */
  function suspendTabsRuntime() {
    // 先清除身份绑定，再清空内存列表，避免监听器把本地快照也清空
    boundScope.value = null
    tabs.value = []
    clearRuntimeState()
  }

  /**
   * 彻底清空持久化标签与运行时状态
   * 用于租户切换、进入/退出代入等认证上下文已变化的场景
   */
  function resetTabs() {
    boundScope.value = null
    tabs.value = []
    clearRuntimeState()
    storage.local.remove(STORAGE_KEY.MULTI_TAB)
  }

  /**
   * 动态路由注册后恢复同一身份的标签页，过滤无效路径并立即更新本地快照
   *
   * @param options 当前身份范围与路由校验能力
   * @param options.scope 当前认证的用户、身份和租户范围
   * @param options.pathPrefix 当前身份的路由命名空间前缀
   * @param options.hasRoute 判断路由仍然存在的函数
   */
  function reconcileTabsForAuth(options: {
    scope: MultiTabAuthScope
    pathPrefix: string
    hasRoute: (name: string) => boolean
  }) {
    // 1. 读取本地快照，并检查保存的每个页签是否具有必需字段
    const snapshot = parseMultiTabPersistedSnapshot(storage.local.get(STORAGE_KEY.MULTI_TAB))

    const typedSnapshot = snapshot && snapshot.tabs.every(isMultiTabEntry)
      ? { scope: snapshot.scope, tabs: snapshot.tabs }
      : null

    // 2. 检查身份和路由，只有允许恢复时才整理页签顺序
    const decision = decideMultiTabReconcile(typedSnapshot, options.scope, {
      pathPrefix: options.pathPrefix,
      hasRoute: options.hasRoute,
    })

    const nextTabs = decision.action === 'restore'
      ? pinFirst(decision.tabs)
      : []

    const persisted = buildMultiTabPersistedSnapshot(
      options.scope,
      decision.action === 'restore'
        ? { action: 'restore', tabs: nextTabs }
        : { action: 'clear' },
    )

    // 3. 先保存处理结果，再更新绑定身份与内存页签，并清除上一次登录的临时状态
    storage.local.set(STORAGE_KEY.MULTI_TAB, persisted)
    boundScope.value = options.scope
    clearRuntimeState()
    tabs.value = nextTabs
  }

  return {
    tabs,
    activeTabPath,
    pendingTabPath,
    pendingNewTab,
    displayActiveTabPath,
    cachedNames,
    refreshKeys,
    addTab,
    setTabTitle,
    registerCloseGuard,
    findCloseGuard,
    findRangeClosePaths,
    findAllClosePaths,
    isTabPending,
    refreshTab,
    togglePin,
    closeTab,
    closeTabsByRange,
    closeAllTabs,
    unpinAllTabs,
    reorderTabs,
    suspendTabsRuntime,
    resetTabs,
    reconcileTabsForAuth,
  }
})
