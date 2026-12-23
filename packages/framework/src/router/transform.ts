import type { AuthMenuEntry } from '@panova/framework/service/api'
import type { RouteRecordRaw } from 'vue-router'
import type { AppNamespace } from './namespaces'
import { OPERATION_LOG_PATH_SEGMENT, OPERATION_LOG_ROUTE_SUFFIX } from '@panova/framework/constants'
import { COMMON_STATUS, isMenuDirectory } from '@panova/framework/enums'
import { getPluginDeclarations, isPluginActive } from '@panova/kit'
import { getRouterHost } from './host'
import { createMenuEntry, normalizeTenantCenterMenu, toMenuGroups } from './menu-transform'
import {
  buildSourcePath,
  toChildPath,
  toNamespacedPath,
  toNamespacedRouteName,
} from './route-path'
import {
  findPageModule,
  loadOperationLogPage,
  loadRecordDefinition,
  loadRecordPage,
  matchViewLoader,
  withRouteName,
} from './view-loader'

export { mergeMenuGroups } from './menu-transform'
export { buildNamespacePath, buildPostLoginRedirect, findMenuRouteName } from './route-path'
export { withRouteName } from './view-loader'

/** 记录页路由名在父页面路由名后追加的后缀 */
const RECORD_ROUTE_SUFFIX = '-Record'

/** 菜单树转换的中间结果：同一棵后端菜单树会同时产出路由和侧栏菜单 */
interface MenuTreeTransform {
  routes: RouteRecordRaw[]
  menus: App.MenuEntry[]
}

/** 单个后端菜单节点转换后的结果；隐藏菜单仍可能生成路由，但不会生成侧栏菜单；页面路由后可能跟着它的记录页和操作日志页路由 */
interface MenuNodeTransform {
  routes: RouteRecordRaw[]
  menu: Nullable<App.MenuEntry>
}

/**
 * 将后端菜单树转成动态路由和已分组的侧栏菜单
 *
 * @param items 后端返回的菜单树，即当前登录身份可见的全部菜单
 * @param namespace 当前后台分区，路由名和路径都会加上分区前缀
 * @returns 可注册到 Vue Router 的动态路由，以及按分组标签整理好的侧栏菜单
 */
export function transformRoutes(
  items: AuthMenuEntry[],
  namespace: AppNamespace,
): { routes: RouteRecordRaw[], groups: App.MenuGroup[] } {
  const { routes, menus } = transformMenuTree(items, namespace)

  return {
    routes,
    groups: toMenuGroups(menus),
  }
}

/**
 * 逐层转换菜单树，为每个节点生成页面路由和侧边栏菜单
 *
 * @param items 当前层级的后端菜单节点
 * @param namespace 当前后台分区
 * @param parent 父目录的路由路径，顶层调用为空串
 * @returns 当前层级产出的路由数组和侧栏菜单数组
 */
function transformMenuTree(
  items: AuthMenuEntry[],
  namespace: AppNamespace,
  parent = '',
): MenuTreeTransform {
  const nodes = items.map(item => transformMenuNode(normalizeTenantCenterMenu(item, namespace), namespace, parent))

  return {
    routes: nodes.flatMap(({ routes }) => routes),
    menus: nodes.flatMap(({ menu }) => menu
      ? [menu]
      : []),
  }
}

/**
 * 转换单个后端菜单节点，同时保留“生成路由”和“生成侧栏菜单”两条分支
 *
 * @param item 后端菜单节点
 * @param namespace 当前后台分区
 * @param parent 父目录的路由路径，顶层为空串
 * @returns 生成的路由数组和侧栏菜单；没有路由时为空数组，没有菜单时为 null
 */
function transformMenuNode(
  item: AuthMenuEntry,
  namespace: AppNamespace,
  parent: string,
): MenuNodeTransform {
  const ownerPluginId = item.pluginId?.trim()

  // 1. 显式归属插件未安装或不可用时，整项（含外链、iframe、隐藏页及专属目录）直接跳过
  if (ownerPluginId && !isPluginActive(ownerPluginId))
    return { routes: [], menu: null }

  const title = item.i18nKey || item.name

  const isDirectory = isMenuDirectory(item.type ?? 0)

  const subTree = transformChildMenus(item, namespace)

  // 2. 逐层过滤无可用后代的目录，避免插件菜单被剔除或只保留旧目录授权时产生空目录
  if (isDirectory && !subTree?.routes.length && !subTree?.menus.length)
    return { routes: [], menu: null }

  // 3. 匹配普通页面的视图加载器；属于未启用插件的页面直接整项跳过，既不生成侧栏菜单也不挂 404 路由
  let pageLoader: Nullable<() => Promise<{ default: import('vue').Component }>> = null

  if (!isDirectory && !item.linkUrl && !item.iframeUrl && item.component) {
    const matched = matchViewLoader(namespace.key, item.component, item.pluginId)

    if (matched.status === 'plugin-unavailable')
      return { routes: [], menu: null }

    if (matched.status === 'found') {
      pageLoader = matched.loader
    }
    else {
      console.warn(`[路由] 未找到动态组件：${namespace.key}:${item.component}`)
      pageLoader = getRouterHost().errorPages.notFound
    }
  }

  // 4. 生成当前节点的路由与侧栏菜单项（隐藏菜单或下级无可展示项的目录不出现在侧栏，隐藏叶子菜单仍保留路由）
  const routes = createMenuRoutes(item, title, namespace, parent, subTree?.routes, pageLoader)

  const hideInSidebar = item.visible === COMMON_STATUS.DISABLED
    || (isDirectory && !subTree?.menus.length)

  const menu = hideInSidebar
    ? null
    : createMenuEntry(item, title, namespace, parent, subTree?.menus, !parent)

  return { routes, menu }
}

/**
 * 目录节点才递归转换子菜单；普通页面即使带 children 也不作为路由目录处理
 *
 * @param item 后端菜单节点
 * @param namespace 当前后台分区
 * @returns 非目录节点或没有子菜单时返回 null
 */
function transformChildMenus(item: AuthMenuEntry, namespace: AppNamespace): Nullable<MenuTreeTransform> {
  if (!isMenuDirectory(item.type ?? 0) || !item.children?.length)
    return null

  return transformMenuTree(item.children, namespace, item.routePath ?? '')
}

/**
 * 创建菜单节点的全部路由：页面路由，以及同目录存在 `record.ts`、`operation-log.ts` 时的记录页和操作日志页路由
 *
 * @param item 后端菜单节点
 * @param title 路由 meta 中的展示标题
 * @param namespace 当前后台分区
 * @param parent 父目录的路由路径，顶层为空串
 * @param subRoutes 已转换好的子级路由；存在时当前节点按目录路由处理
 * @param pageLoader 已匹配的页面视图加载器，目录或外链等场景为空
 * @returns 该节点生成的路由；外链或缺少路由名、路由路径的节点返回空数组
 */
function createMenuRoutes(
  item: AuthMenuEntry,
  title: string,
  namespace: AppNamespace,
  parent: string,
  subRoutes: RouteRecordRaw[] | undefined,
  pageLoader: Nullable<() => Promise<{ default: import('vue').Component }>>,
): RouteRecordRaw[] {
  const route = createMenuRoute(item, title, namespace, parent, subRoutes, pageLoader)

  if (!route)
    return []

  const recordRoute = createRecordRoute(item, namespace, route)

  const operationLogRoute = createOperationLogRoute(item, namespace, route)

  // 旧租户页面地址只在当前菜单有权限注册时提供跳转
  const legacyRoute = createLegacyTenantRoute(item, namespace, route)

  return [
    route,
    recordRoute,
    operationLogRoute,
    legacyRoute,
  ].filter((value): value is RouteRecordRaw => value != null)
}

/**
 * 为租户中心页面保留旧地址，跳转时保留查询参数和锚点
 *
 * @param item 使用新路径的菜单节点
 * @param namespace 当前后台分区
 * @param route 当前菜单已生成的页面路由
 * @returns 旧地址的跳转路由，不适用时返回 null
 */
function createLegacyTenantRoute(
  item: AuthMenuEntry,
  namespace: AppNamespace,
  route: RouteRecordRaw,
): Nullable<RouteRecordRaw> {
  const name = route.name

  if (namespace.key !== 'platform' || route.children || item.iframeUrl || !name)
    return null

  const legacyPath = item.routePath?.replace(/^\/tenant-center\/(tenant(?:-plan)?)$/, '/system/$1')

  if (!legacyPath || legacyPath === item.routePath)
    return null

  return {
    path: toNamespacedPath(legacyPath, namespace.prefix),
    redirect: to => ({ name, query: to.query, hash: to.hash }),
  }
}

/**
 * 为声明了 record.ts 的普通页面生成同级记录路由，目录与内嵌页跳过
 *
 * @param item 后端菜单节点
 * @param namespace 当前后台分区
 * @param route 已生成的页面路由
 * @returns 记录页路由；不适用时返回 null
 */
function createRecordRoute(
  item: AuthMenuEntry,
  namespace: AppNamespace,
  route: RouteRecordRaw,
): Nullable<RouteRecordRaw> {
  if (route.children || item.iframeUrl || !item.component || !route.name)
    return null

  const loader = loadRecordDefinition(namespace.key, item.component)

  if (!loader)
    return null

  const parentName = String(route.name)

  const recordName = `${parentName}${RECORD_ROUTE_SUFFIX}`

  return {
    path: `${route.path}/:id`,
    name: recordName,
    component: loadRecordPage(loader, recordName),
    meta: { ...route.meta, recordOf: parentName },
  }
}

/**
 * 为声明了 operation-log.ts 的普通页面生成同级操作日志路由，目录与内嵌页跳过
 *
 * @param item 后端菜单节点
 * @param namespace 当前后台分区
 * @param route 已生成的页面路由
 * @returns 操作日志页路由；不适用时返回 null
 */
function createOperationLogRoute(
  item: AuthMenuEntry,
  namespace: AppNamespace,
  route: RouteRecordRaw,
): Nullable<RouteRecordRaw> {
  if (route.children || item.iframeUrl || !item.component || !route.name)
    return null

  const loader = findPageModule(
    getRouterHost().operationLogModules,
    getPluginDeclarations('operationLog'),
    namespace.key,
    item.component,
    'operation-log.ts',
  )

  if (!loader)
    return null

  const parentName = String(route.name)

  const pageName = `${parentName}${OPERATION_LOG_ROUTE_SUFFIX}`

  return {
    path: `${route.path}/:id/${OPERATION_LOG_PATH_SEGMENT}`,
    name: pageName,
    component: loadOperationLogPage(loader, pageName),
    meta: { ...route.meta, operationLogOf: parentName },
  }
}

/**
 * 创建 Vue Router 路由
 * 外部链接不添加路由，内嵌页面使用固定容器，普通菜单按 `component` 加载
 *
 * @param item 后端菜单节点
 * @param title 路由 meta 中的展示标题
 * @param namespace 当前后台分区
 * @param parent 父目录的路由路径，顶层为空串
 * @param subRoutes 已转换好的子级路由；存在时当前节点按目录路由处理
 * @param pageLoader 已匹配的页面视图加载器，目录或内嵌页场景为空
 * @returns 外链或缺少路由名、路由路径的节点返回 null
 */
function createMenuRoute(
  item: AuthMenuEntry,
  title: string,
  namespace: AppNamespace,
  parent: string,
  subRoutes: RouteRecordRaw[] | undefined,
  pageLoader: Nullable<() => Promise<{ default: import('vue').Component }>>,
): Nullable<RouteRecordRaw> {
  // 1. 外链或缺少路由名、路由路径的菜单不生成路由
  if (item.linkUrl || !item.routeName || !item.routePath)
    return null

  // 2. 组装分区路由名、路径与通用路由元信息
  const routeName = toNamespacedRouteName(item.routeName, namespace)

  const sourcePath = buildSourcePath(item.routePath, parent)

  const routePath = toChildPath(
    toNamespacedPath(sourcePath, namespace.prefix),
    parent
      ? toNamespacedPath(parent, namespace.prefix)
      : namespace.prefix,
  )

  const shared = {
    path: routePath,
    name: routeName,
    meta: {
      title,
      icon: item.icon,
      // 后端未显式关闭时默认缓存；只有 keepAlive 明确为 0 的页面不进入 KeepAlive
      keepAlive: item.keepAlive !== COMMON_STATUS.DISABLED,
      namespace: namespace.key,
      ...(item.iframeUrl
        ? { iframeUrl: item.iframeUrl }
        : {}),
    },
  }

  // 3. 目录节点不渲染自身组件，仅挂载子路由并将根路径重定向到首个子路由
  if (subRoutes) {
    // 目录不渲染组件：RouterView 会跳过无组件记录，让布局的单层出口直接渲染叶子页面，
    // 避免缓存中的嵌套 RouterView 跟随全局路由重复创建其他分支的页面
    return {
      ...shared,
      redirect: subRoutes[0]?.name
        ? { name: subRoutes[0].name }
        : undefined,
      children: subRoutes,
    }
  }

  // 4. 叶子页面：内嵌页面使用固定容器，普通页面使用已匹配的页面加载器，未命中时回退到 404 页面
  const loader = item.iframeUrl
    ? () => import('../mechanisms/iframe/index.vue')
    : (pageLoader ?? getRouterHost().errorPages.notFound)

  return {
    ...shared,
    component: withRouteName(loader, routeName),
  }
}
