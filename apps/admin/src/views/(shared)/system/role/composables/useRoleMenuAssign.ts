import type { SysMenuResult } from '@panova/framework/service/api'
import { invalidateTableInitializations } from '@panova/framework/composables/table-filter'
import { isMenuButton } from '@panova/framework/enums'
import { fetchRoleAssignableMenuTree, fetchRoleMenuAssign, fetchRoleMenuIds } from '@panova/framework/service/api'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useRaceGuard } from '@panova/utils/composables/useRaceGuard'
import { computed, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'

/** 角色菜单分配树的节点 */
export type RoleMenuTreeNode = Pick<SysMenuResult, 'id' | 'name' | 'i18nKey' | 'type' | 'icon' | 'permission'> & {
  children: RoleMenuTreeNode[]
  buttons: SysMenuResult[]
}

/**
 * 将混合菜单树拆分为授权树和按钮集合
 * 按钮从子节点剥离，挂到所属菜单
 *
 * @param nodes 含按钮的完整菜单树
 * @returns 按钮挂在 buttons 字段上的授权树
 */
function buildMenuTreeNodes(nodes: SysMenuResult[]): RoleMenuTreeNode[] {
  return nodes
    .filter(node => !isMenuButton(node.type))
    .map((node) => {
      const allChildren = node.children ?? []

      const buttons = allChildren.filter(child => isMenuButton(child.type))

      const subTree = buildMenuTreeNodes(allChildren)

      return {
        id: node.id,
        name: node.name,
        i18nKey: node.i18nKey,
        type: node.type,
        icon: node.icon,
        permission: node.permission,
        children: subTree,
        buttons,
      }
    })
}

/**
 * 递归收集授权树中的目录与菜单 ID
 *
 * @param nodes 授权树节点列表
 * @returns 全部目录与菜单的 id 列表，不含按钮
 */
function collectTreeIds(nodes: RoleMenuTreeNode[]): string[] {
  const ids: string[] = []

  /**
   * 递归收集授权树中的目录和菜单 ID，不包含按钮
   * @param list 当前层级的菜单列表
   */
  const walk = (list: RoleMenuTreeNode[]) => {
    for (const item of list) {
      ids.push(item.id)
      walk(item.children)
    }
  }

  walk(nodes)
  return ids
}

/**
 * 递归收集子树内全部菜单与按钮 ID（含节点自身）
 *
 * @param node 子树根节点
 * @returns 子树内全部菜单与按钮的 id 列表
 */
function collectSubtreeIds(node: RoleMenuTreeNode): string[] {
  const ids: string[] = []

  /**
   * 递归收集当前菜单及其按钮和后代节点 ID
   * @param item 当前遍历的菜单节点
   */
  const walk = (item: RoleMenuTreeNode) => {
    ids.push(item.id, ...item.buttons.map(btn => btn.id))
    for (const child of item.children) {
      walk(child)
    }
  }

  walk(node)
  return ids
}

/**
 * 判断菜单节点是否存在已勾选的直属按钮或子菜单
 *
 * @param node 待判断的菜单节点
 * @param selected 当前已勾选的 id 集合
 * @returns 存在已勾选的直属按钮或子菜单时为 true
 */
function hasSelectedDescendant(node: RoleMenuTreeNode, selected: Set<string>): boolean {
  return node.buttons.some(btn => selected.has(btn.id))
    || node.children.some(child => selected.has(child.id))
}

/**
 * 管理角色菜单授权树、按钮勾选和保存快照
 * @returns 授权树状态与勾选、提交操作
 */
export function useRoleMenuAssign() {
  const { t } = useI18n()

  /** 角色切换时作废较早的授权加载 */
  const { loading, run, invalidate } = useRaceGuard()

  /** 保存请求返回前禁止再次提交 */
  const { state: submitting, setTrue: startSubmitting, setFalse: stopSubmitting } = useBoolean()

  /** 包含按钮的完整菜单目录缓存 */
  const fullTree = shallowRef<SysMenuResult[]>([])

  /** 供面板展示的菜单树，按钮挂在所属菜单下 */
  const treeNodes = computed<RoleMenuTreeNode[]>(() => buildMenuTreeNodes(fullTree.value))

  // 已授权的菜单与按钮 ID
  const selectedIds = ref<Set<string>>(new Set())

  // 当前菜单节点，决定按钮权限展示范围
  const selectedTreeNodeId = ref<Nullable<string>>(null)

  // 树节点展开状态
  const expandedIds = ref<Set<string>>(new Set())

  let savedSelection: {
    roleId: string
    menuIds: string[]
    version: number
  } | null = null

  /** 按 selectedTreeNodeId 在树里定位正在查看按钮的菜单 */
  const selectedTreeNode = computed<Nullable<RoleMenuTreeNode>>(() => {
    if (!selectedTreeNodeId.value) {
      return null
    }

    const target = selectedTreeNodeId.value

    let found: Nullable<RoleMenuTreeNode> = null

    /**
     * 在授权树中查找当前展开按钮权限的菜单
     * @param list 当前层级的菜单列表
     */
    const walk = (list: RoleMenuTreeNode[]) => {
      for (const item of list) {
        if (found) {
          return
        }
        if (item.id === target) {
          found = item
          return
        }
        walk(item.children)
      }
    }

    walk(treeNodes.value)
    return found
  })

  /** 选中菜单下可勾选的按钮；没有选中菜单时为空 */
  const currentButtons = computed<SysMenuResult[]>(() => selectedTreeNode.value?.buttons ?? [])

  /** 菜单父子关系与按钮所属菜单的索引 */
  const treeIndex = computed(() => {
    const parentByNodeId = new Map<string, Nullable<string>>()

    const nodeById = new Map<string, RoleMenuTreeNode>()

    const menuNodeByButtonId = new Map<string, RoleMenuTreeNode>()

    /**
     * 递归建立菜单父子关系和按钮所属菜单索引
     * @param list 当前层级的菜单列表
     * @param parentId 当前层级的父菜单 ID
     */
    const walk = (list: RoleMenuTreeNode[], parentId: Nullable<string>) => {
      for (const node of list) {
        parentByNodeId.set(node.id, parentId)
        nodeById.set(node.id, node)
        for (const btn of node.buttons) {
          menuNodeByButtonId.set(btn.id, node)
        }
        walk(node.children, node.id)
      }
    }

    walk(treeNodes.value, null)
    return { parentByNodeId, nodeById, menuNodeByButtonId }
  })

  /**
   * 检查授权树是否包含指定目录、菜单或按钮
   *
   * @param id 待检查的 ID
   */
  function hasTreeMenuId(id: string): boolean {
    const { nodeById, menuNodeByButtonId } = treeIndex.value

    return nodeById.has(id) || menuNodeByButtonId.has(id)
  }

  /**
   * 自下而上同步祖先勾选状态，仅保留仍有已选按钮或子菜单的菜单 ID
   *
   * @param set 勾选 id 集合，直接在该集合上增删
   * @param fromMenuId 回溯起点菜单 id，传 null 时不处理
   */
  function reconcileAncestors(set: Set<string>, fromMenuId: Nullable<string>) {
    const { parentByNodeId, nodeById } = treeIndex.value

    let currentId: Nullable<string> = fromMenuId
    while (currentId) {
      const node = nodeById.get(currentId)

      if (!node) {
        break
      }
      if (hasSelectedDescendant(node, set)) {
        set.add(node.id)
      }
      else {
        set.delete(node.id)
      }
      currentId = parentByNodeId.get(currentId) ?? null
    }
  }

  /**
   * 从叶子向上检查整棵树
   * 加载已授权 ID 后，只要有子项被勾选就补上父菜单
   *
   * @param set 当前角色已勾选的菜单和按钮 ID
   */
  function reconcileAll(set: Set<string>) {
    /**
     * 先处理后代，再将已选子项对应的父菜单补入集合
     * @param node 当前遍历的菜单节点
     */
    const walk = (node: RoleMenuTreeNode) => {
      for (const child of node.children) {
        walk(child)
      }
      if (hasSelectedDescendant(node, set)) {
        set.add(node.id)
      }
    }

    for (const node of treeNodes.value) {
      walk(node)
    }
  }

  /** 查询当前操作者可授权的菜单树，已有菜单时直接复用，首次显示时收起各层节点 */
  async function loadFullMenuTree() {
    if (fullTree.value.length > 0) {
      return
    }

    const menuTree = await fetchRoleAssignableMenuTree()

    fullTree.value = menuTree
    expandedIds.value = new Set()
  }

  /**
   * 并行读取授权页可见的菜单树和目标角色已有的菜单 ID
   *
   * @param roleId 目标角色 ID
   */
  async function loadAssignedMenuIds(roleId: string) {
    // 1. 先清空旧角色的勾选和当前节点，避免请求期间继续展示旧授权
    selectedIds.value = new Set()
    selectedTreeNodeId.value = null
    savedSelection = null

    // 2. 并行读取菜单树和角色菜单 ID
    await run(async (isStale) => {
      try {
        const [, roleMenus] = await Promise.all([
          loadFullMenuTree(),
          fetchRoleMenuIds(roleId),
        ])

        if (isStale()) {
          return
        }

        // 3. 按授权树回显角色勾选，并补齐已选项的上级菜单
        const normalized = new Set(roleMenus.menuIds.map(String).filter(hasTreeMenuId))

        reconcileAll(normalized)
        selectedIds.value = normalized
        savedSelection = {
          roleId,
          menuIds: Array.from(normalized),
          version: roleMenus.version,
        }
      }
      catch (error) {
        if (!isStale()) {
          toastRequestError(error)
        }
      }
    })
  }

  /**
   * 保存角色的菜单勾选，服务端保留操作者无权调整的已有授权
   *
   * @param roleId 目标角色 ID
   */
  async function submitAssign(roleId: string) {
    // 1. 确认该角色的授权已成功加载，避免用空集合覆盖原授权
    if (loading.value || submitting.value) {
      return
    }
    if (savedSelection?.roleId !== roleId) {
      toast.warning(t('common.assignNotLoaded'))
      return
    }

    // 2. 禁止重复提交，并固定本次要保存的菜单清单
    startSubmitting()
    try {
      // 记录本次提交内容，保存成功后供还原勾选使用，避免把新草稿记为已保存
      const submittedSelection = {
        roleId,
        menuIds: Array.from(selectedIds.value).filter(hasTreeMenuId),
        version: savedSelection.version,
      }

      const version = await fetchRoleMenuAssign(submittedSelection)

      if (version !== submittedSelection.version)
        void invalidateTableInitializations()

      // 3. 当前仍是同一角色时才更新已保存的勾选记录和版本号
      if (savedSelection?.roleId === roleId) {
        savedSelection = {
          ...submittedSelection,
          version,
        }
      }
      toast.success(t('common.saveSuccess'))
    }
    finally {
      stopSubmitting()
    }
  }

  /** 清空勾选态与当前菜单节点（角色切换或未选中时调用） */
  function resetSelection() {
    invalidate()
    savedSelection = null
    selectedIds.value = new Set()
    selectedTreeNodeId.value = null
  }

  /**
   * 仅恢复当前角色已加载或保存的授权；不重新请求，也不重建树的展示状态
   * @param roleId 当前角色 ID，须与已保存快照一致
   */
  function restoreSelection(roleId: string) {
    if (loading.value || submitting.value || savedSelection?.roleId !== roleId) {
      return
    }
    selectedIds.value = new Set(savedSelection.menuIds)
    toast.success(t('page.system.role.assignMenuRestoreSuccess'))
  }

  /**
   * 切换单个菜单或按钮的授权状态，并自下而上同步祖先勾选态
   *
   * @param id 菜单或按钮 id
   * @param checked true 为勾选，false 为取消勾选
   */
  function toggleId(id: string, checked: boolean) {
    const next = new Set(selectedIds.value)

    if (checked) {
      next.add(id)
    }
    else {
      next.delete(id)
    }

    const menuNode = treeIndex.value.menuNodeByButtonId.get(id)

    reconcileAncestors(next, menuNode?.id ?? null)
    selectedIds.value = next
  }

  /**
   * 切换树节点授权状态，并同步其子节点与按钮权限
   *
   * @param node 目录或菜单节点，整棵子树跟随勾选或取消
   * @param checked true 为勾选，false 为取消勾选
   */
  function toggleTreeNode(node: RoleMenuTreeNode, checked: boolean) {
    const next = new Set(selectedIds.value)

    for (const id of collectSubtreeIds(node)) {
      if (checked) {
        next.add(id)
      }
      else {
        next.delete(id)
      }
    }
    reconcileAncestors(next, treeIndex.value.parentByNodeId.get(node.id) ?? null)
    selectedIds.value = next
  }

  /**
   * 全选或清空整棵授权树：勾选时纳入全部目录、菜单与按钮，取消时整体清空
   *
   * @param checked 当前选项是否选中
   */
  function toggleAll(checked: boolean) {
    if (!checked) {
      selectedIds.value = new Set()
      return
    }

    const next = new Set<string>()

    /**
     * 收集菜单、按钮及所有下级节点的 ID
     * @param node 当前遍历的菜单节点
     */
    const walk = (node: RoleMenuTreeNode) => {
      next.add(node.id)
      for (const btn of node.buttons) {
        next.add(btn.id)
      }
      for (const child of node.children) {
        walk(child)
      }
    }

    for (const node of treeNodes.value) {
      walk(node)
    }
    selectedIds.value = next
  }

  /**
   * 切换树节点展开/折叠
   *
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

  /** 展开授权树全部节点 */
  function expandAll() {
    expandedIds.value = new Set(collectTreeIds(treeNodes.value))
  }

  /** 折叠授权树全部节点 */
  function collapseAll() {
    expandedIds.value = new Set()
  }

  /**
   * 展开指定菜单的按钮权限；再次选择同一菜单时收起
   *
   * @param id 用户选中的菜单 ID
   */
  function selectTreeNode(id: string) {
    selectedTreeNodeId.value = selectedTreeNodeId.value === id
      ? null
      : id
  }

  return {
    loading,
    submitting,
    treeNodes,
    selectedIds,
    selectedTreeNodeId,
    selectedTreeNode,
    currentButtons,
    expandedIds,
    loadAssignedMenuIds,
    submitAssign,
    resetSelection,
    restoreSelection,
    toggleId,
    toggleTreeNode,
    toggleAll,
    toggleExpand,
    expandAll,
    collapseAll,
    selectTreeNode,
  }
}

export type UseRoleMenuAssignReturn = ReturnType<typeof useRoleMenuAssign>
