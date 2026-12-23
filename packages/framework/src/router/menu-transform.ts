import type { AuthMenuEntry } from '@panova/framework/service/api'
import type { AppNamespace } from './namespaces'
import { getIcon } from '@panova/ui/lib/icons'
import { groupBy } from 'es-toolkit'
import { buildSourcePath, toNamespacedPath, toNamespacedRouteName } from './route-path'

/** 侧栏菜单的导航目标：外链、子菜单和内部路由三种类型互斥 */
type MenuNavigation =
  | Pick<App.MenuEntry, 'linkUrl'>
  | Pick<App.MenuEntry, 'children'>
  | Pick<App.MenuEntry, 'path'>

/**
 * 兼容尚未同步的租户中心菜单，将旧页面路径和组件路径转到新目录
 *
 * @param item 后端菜单节点
 * @param namespace 当前后台分区，仅迁移平台租户页面
 * @returns 使用新路径的菜单副本，其余菜单保持原值
 */
export function normalizeTenantCenterMenu(item: AuthMenuEntry, namespace: AppNamespace): AuthMenuEntry {
  if (namespace.key !== 'platform' || item.linkUrl || item.iframeUrl)
    return item

  const component = item.component?.replace(/^\/?system\/(tenant(?:-plan)?)(\/index)?(?:\.vue)?\/?$/, 'tenant-center/$1$2')

  const routePath = item.routePath?.replace(/^\/system\/(tenant(?:-plan)?)$/, '/tenant-center/$1')

  const i18nKey = item.i18nKey === 'route.tenantCenter'
    ? 'route.tenantCenter.title'
    : item.i18nKey === 'route.system.tenant'
      ? 'route.tenantCenter.tenant'
      : item.i18nKey === 'tenantPlan.title'
        ? 'route.tenantCenter.tenantPlan'
        : item.i18nKey

  return {
    ...item,
    component,
    routePath,
    i18nKey,
  }
}

/**
 * 合并菜单分组时按 path/link/key 去重，同时递归清理子菜单中的重复项
 *
 * @param items 合并后可能含重复项的菜单列表
 * @returns 去重后的菜单列表，保留首次出现的顺序
 */
export function uniqueMenuItems(items: App.MenuEntry[]): App.MenuEntry[] {
  const keys = new Set<string>()

  const result: App.MenuEntry[] = []

  for (const item of items) {
    // 优先使用 path 或 linkUrl 作为跳转地址；两者都没有时才使用菜单 key
    const key = item.path ?? item.linkUrl ?? item.key

    if (keys.has(key))
      continue

    keys.add(key)
    result.push(item.children
      ? {
          ...item,
          children: uniqueMenuItems(item.children),
        }
      : item)
  }

  return result
}

/**
 * 合并名称相同的菜单分组；后端菜单和前端固定菜单都会在登录时传到这里
 *
 * @param groups 待合并的菜单分组，允许出现同名分组
 * @returns 按分组名合并去重后的分组列表
 */
export function mergeMenuGroups(groups: App.MenuGroup[]): App.MenuGroup[] {
  return Object.entries(groupBy(groups, group => group.label)).map(([label, items]) => ({
    label,
    items: uniqueMenuItems(items.flatMap(item => item.items)),
  }))
}

/**
 * 按输入顺序为相邻顶层菜单分组，同名但不相邻的分组保持分开
 *
 * @param items 顶层侧栏菜单列表
 * @returns 按分组标签整理好的菜单
 */
export function toMenuGroups(items: App.MenuEntry[]): App.MenuGroup[] {
  const groups: App.MenuGroup[] = []

  for (const item of items) {
    const label = item.groupLabel ?? 'nav.group.platform'

    const { groupLabel: _groupLabel, ...menuEntry } = item

    const last = groups.at(-1)

    if (last?.label === label) {
      last.items.push(menuEntry)
      continue
    }
    groups.push({
      label,
      items: [menuEntry],
    })
  }
  return groups
}

/**
 * 创建侧栏菜单的导航目标；优先级固定为外链 > 子菜单 > 内部路由
 *
 * @param item 后端菜单节点
 * @param namespace 当前后台分区
 * @param parent 父目录的路由路径，用于按相对路径拼接页面地址
 * @param subMenus 已转换好的子级侧栏菜单
 * @returns 三种导航目标都不具备时返回 null
 */
function createMenuNavigation(
  item: AuthMenuEntry,
  namespace: AppNamespace,
  parent: string,
  subMenus: App.MenuEntry[] | undefined,
): Nullable<MenuNavigation> {
  // 外链不进入 Vue Router，也不参与多标签页，因此要优先返回
  if (item.linkUrl)
    return { linkUrl: item.linkUrl }

  if (subMenus?.length)
    return { children: subMenus }

  if (item.routePath) {
    return {
      path: toNamespacedPath(buildSourcePath(item.routePath, parent), namespace.prefix),
    }
  }

  return null
}

/**
 * 创建侧边栏菜单项；依次使用外部链接、子菜单或普通页面路径
 *
 * @param item 后端菜单节点
 * @param title 菜单显示标题，i18nKey 优先于菜单名
 * @param namespace 当前后台分区
 * @param parent 父目录的路由路径，顶层为空串
 * @param subMenus 已转换好的子级侧栏菜单
 * @param isTop 是否顶层菜单，只有顶层菜单保留分组标签
 * @returns 没有可用导航目标时返回 null，不生成侧栏项
 */
export function createMenuEntry(
  item: AuthMenuEntry,
  title: string,
  namespace: AppNamespace,
  parent: string,
  subMenus: App.MenuEntry[] | undefined,
  isTop: boolean,
): Nullable<App.MenuEntry> {
  const navigation = createMenuNavigation(item, namespace, parent, subMenus)

  if (!navigation)
    return null

  const menu: App.MenuEntry = {
    key: item.routeName
      ? toNamespacedRouteName(item.routeName, namespace)
      : item.id,
    label: title,
    icon: getIcon(item.icon),
    ...navigation,
  }

  if (isTop && item.groupLabel)
    menu.groupLabel = item.groupLabel

  return menu
}
