import type { SysMenuResult } from '@panova/framework/service/api'
import type { Ref } from 'vue'
import type { MenuDomainTab } from './useMenuDomainEdit'
import { useMenuLabel } from '@panova/framework/composables/useMenuLabel'
import { isMenuButton, isMenuDirectory, isMenuPage } from '@panova/framework/enums'
import { computed, ref, watch } from 'vue'
import { flattenMenuTree } from '../shared/menu-form'
import { filterMenuTreeByDomain } from './useMenuDomainEdit'

interface UseMenuSubtreeTableOptions {
  /** 是否按平台后台或租户后台的可用范围筛选 */
  enableDomainTabs?: boolean
  /** 是否在菜单行下直接展开按钮资源 */
  enableInlineButtons?: boolean
}

/**
 * 从菜单树中移除按钮节点，避免按钮同时出现在菜单主表和资源表
 *
 * @param nodes 含按钮的完整菜单树
 * @returns 仅保留目录与菜单的新树
 */
function removeButtonNodes(nodes: SysMenuResult[]): SysMenuResult[] {
  return nodes
    .filter(node => !isMenuButton(node.type))
    .map(node => ({
      ...node,
      children: removeButtonNodes(node.children ?? []),
    }))
}

/**
 * 按父菜单 ID 索引一次返回树中的直属按钮
 * @param nodes 当前层级的菜单树
 * @param index 菜单 ID 到直属按钮的索引
 */
function collectButtons(nodes: SysMenuResult[], index: Map<string, SysMenuResult[]>) {
  for (const node of nodes) {
    if (isMenuButton(node.type)) {
      continue
    }

    const children = node.children ?? []

    index.set(node.id, children.filter(child => isMenuButton(child.type)))
    collectButtons(children, index)
  }
}

/**
 * 收集树中所有节点 ID
 * @param nodes 当前层级的菜单树
 * @param ids 收集结果
 */
function collectIds(nodes: SysMenuResult[], ids: Set<string>) {
  for (const node of nodes) {
    ids.add(node.id)
    collectIds(node.children ?? [], ids)
  }
}

/**
 * 按名称、路由或组件路径筛选菜单树，命中的菜单保留上级目录，层级不断开
 *
 * @param nodes 待筛选的菜单树
 * @param keyword 统一小写后的搜索词
 * @param menuName 取菜单显示名称，搜索同时匹配显示名称和原始名称
 * @returns 只含命中节点及其上级的新树
 */
function filterMenuTreeByKeyword(nodes: SysMenuResult[], keyword: string, menuName: (menu: SysMenuResult) => string): SysMenuResult[] {
  return nodes.flatMap((node) => {
    const children = filterMenuTreeByKeyword(node.children ?? [], keyword, menuName)

    const matched = [
      menuName(node),
      node.name,
      node.routePath,
      node.component,
    ]
      .some(text => (text ?? '').toLowerCase().includes(keyword))

    return matched || children.length > 0
      ? [
          { ...node, children },
        ]
      : []
  })
}

/**
 * 统计目录下的菜单数量，不含目录本身和按钮
 * @param node 要统计的目录
 */
function countMenus(node: SysMenuResult): number {
  return (node.children ?? []).reduce(
    (total, child) => total + (isMenuDirectory(child.type)
      ? countMenus(child)
      : 1),
    0,
  )
}

/**
 * 全宽菜单树：管理展开、搜索、范围筛选，以及菜单行下展开的按钮资源
 *
 * @param roots 后端返回的完整菜单树，含按钮
 * @param options 功能开关与数据来源配置
 * @returns 树表数据、展开与筛选状态，以及按钮资源的展开方法
 */
export function useMenuSubtreeTable(
  roots: Ref<SysMenuResult[]>,
  options: UseMenuSubtreeTableOptions = {},
) {
  const { menuName } = useMenuLabel()

  /** 剔除按钮后的完整菜单树 */
  const menuTree = computed(() => removeButtonNodes(roots.value))

  /** 树表当前展开的目录，默认全部收起 */
  const expandedIds = ref<Set<string>>(new Set())

  /** 菜单名称、路由或组件路径的搜索词 */
  const keyword = ref('')

  /** 菜单所属业务域的筛选页签 */
  const activeDomainTab = ref<MenuDomainTab>('all')

  /** 当前入口是否显示业务域页签 */
  const domainTabsEnabled = computed(() => options.enableDomainTabs === true)

  /** 当前入口是否在菜单行内展示按钮 */
  const inlineButtonsEnabled = computed(() => options.enableInlineButtons === true)

  /** 去空格并统一小写后的搜索词 */
  const normalizedKeyword = computed(() => keyword.value.trim().toLowerCase())

  /** 搜索后的菜单树；没有搜索词时就是完整树 */
  const visibleTree = computed(() =>
    normalizedKeyword.value
      ? filterMenuTreeByKeyword(menuTree.value, normalizedKeyword.value, menuName)
      : menuTree.value,
  )

  // 搜索时展开全部命中路径，否则命中的深层菜单会藏在收起的目录里
  const effectiveExpandedIds = computed(() => {
    if (!normalizedKeyword.value) {
      return expandedIds.value
    }

    const ids = new Set<string>()

    collectIds(visibleTree.value, ids)
    return ids
  })

  /** 只展开指定节点的平铺菜单行 */
  const flatMenuNodes = computed(() => flattenMenuTree(visibleTree.value, effectiveExpandedIds.value))

  // 范围筛选不删行，只让不属于该范围的行变淡，层级保持完整
  const domainMatchedIds = computed(() => {
    const ids = new Set<string>()

    collectIds(filterMenuTreeByDomain(menuTree.value, activeDomainTab.value), ids)
    return ids
  })

  /**
   * 判断菜单行是否因不属于当前范围而变淡
   * @param node 当前菜单行
   */
  function isDimmed(node: SysMenuResult) {
    return activeDomainTab.value !== 'all' && !domainMatchedIds.value.has(node.id)
  }

  /** 目录 ID 到其下全部菜单数量的索引 */
  const menuCountById = computed(() => {
    const index = new Map<string, number>()

    /**
     * 递归登记每个目录下的菜单数量
     * @param nodes 当前层级
     */
    const walk = (nodes: SysMenuResult[]) => {
      for (const node of nodes) {
        if (isMenuDirectory(node.type)) {
          index.set(node.id, countMenus(node))
          walk(node.children ?? [])
        }
      }
    }

    walk(menuTree.value)
    return index
  })

  /** 菜单 ID 到直属按钮列表的索引 */
  const buttonsByMenuId = computed(() => {
    const index = new Map<string, SysMenuResult[]>()

    collectButtons(roots.value, index)
    return index
  })

  /** 每个菜单下的直属按钮数量 */
  const buttonCountByMenuId = computed(() =>
    new Map([...buttonsByMenuId.value].map(([menuId, menuButtons]) => [menuId, menuButtons.length])),
  )

  /** 可展开的目录 ID，全部展开时使用 */
  const expandableIds = computed(() => {
    const ids = new Set<string>()

    /**
     * 递归收集有下级的节点
     * @param nodes 当前层级
     */
    const walk = (nodes: SysMenuResult[]) => {
      for (const node of nodes) {
        if ((node.children ?? []).length > 0) {
          ids.add(node.id)
          walk(node.children ?? [])
        }
      }
    }

    walk(menuTree.value)
    return ids
  })

  /** 是否已展开全部目录 */
  const allExpanded = computed(() =>
    expandableIds.value.size > 0 && [...expandableIds.value].every(id => expandedIds.value.has(id)),
  )

  /** 当前展开按钮资源的菜单，同一时间只展开一个 */
  const selectedMenuNode = ref<Nullable<SysMenuResult>>(null)

  /** 按钮名称或权限码的搜索词 */
  const buttonKeyword = ref('')

  /** 当前菜单的直属按钮列表 */
  const buttons = computed(() => {
    const node = selectedMenuNode.value

    if (!inlineButtonsEnabled.value || !node || !isMenuPage(node.type)) {
      return []
    }
    return buttonsByMenuId.value.get(node.id) ?? []
  })

  // 切换菜单时清空上一个菜单的按钮搜索词
  watch(() => selectedMenuNode.value?.id, () => {
    buttonKeyword.value = ''
  })

  /** 搜索后展示的当前菜单按钮 */
  const filteredButtons = computed(() => {
    const text = buttonKeyword.value.trim().toLowerCase()

    if (!text) {
      return buttons.value
    }
    return buttons.value.filter(
      button => [
        menuName(button),
        button.name,
        button.permission,
      ].some(value => (value ?? '').toLowerCase().includes(text)),
    )
  })

  // 按钮资源挂在可见的菜单行下；行被收起或筛掉后同步收起按钮资源
  watch(flatMenuNodes, (rows) => {
    const selectedId = selectedMenuNode.value?.id

    if (selectedId && !rows.some(row => row.node.id === selectedId)) {
      selectedMenuNode.value = null
    }
  })

  /**
   * 切换目录展开状态，并替换 Set 以触发响应式更新
   * @param id 要展开或收起的菜单 ID
   */
  function toggleExpand(id: string) {
    const next = new Set(expandedIds.value)

    if (next.has(id)) {
      next.delete(id)
    }
    else {
      next.add(id)
    }
    expandedIds.value = next
  }

  /** 全部展开或全部收起目录 */
  function toggleExpandAll() {
    expandedIds.value = allExpanded.value
      ? new Set()
      : new Set(expandableIds.value)
  }

  /**
   * 展开或收起菜单下的按钮资源；再次点击当前菜单时收起
   * @param node 用户点击的菜单
   */
  function toggleButtons(node: SysMenuResult) {
    selectedMenuNode.value = selectedMenuNode.value?.id === node.id
      ? null
      : node
  }

  /**
   * 用刷新后的菜单树替换当前展开的菜单引用，菜单已删除时收起
   * @param findNode 按 ID 在新树中查找菜单的方法
   */
  function syncSelectedMenu(findNode: (id: string) => Nullable<SysMenuResult>) {
    const id = selectedMenuNode.value?.id

    if (id) {
      selectedMenuNode.value = findNode(id)
    }
  }

  return {
    activeDomainTab,
    domainTabsEnabled,
    inlineButtonsEnabled,
    keyword,
    expandedIds,
    effectiveExpandedIds,
    flatMenuNodes,
    allExpanded,
    buttonCountByMenuId,
    menuCountById,
    selectedMenuNode,
    buttons,
    filteredButtons,
    buttonKeyword,
    isDimmed,
    toggleExpand,
    toggleExpandAll,
    toggleButtons,
    syncSelectedMenu,
  }
}
