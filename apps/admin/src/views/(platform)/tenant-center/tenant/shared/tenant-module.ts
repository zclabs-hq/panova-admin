import type { SysMenuResult } from '@panova/framework/service/api'
import { isMenuButton, isTenantAssignable } from '@panova/framework/enums'
import { t } from '@panova/framework/locales'

/** 租户模块树的节点 */
export type TenantModuleNode = Pick<SysMenuResult, 'id' | 'name' | 'i18nKey' | 'type' | 'icon' | 'domains'> & {
  children: TenantModuleNode[]
}

/** 租户模块树节点的勾选状态 */
export type TenantModuleNodeState = 'checked' | 'indeterminate' | 'unchecked'

/** 草稿相对已保存状态的变化：新开通或将关闭 */
export type TenantModuleChange = 'added' | 'removed'

/** 模块树的开通状态筛选 */
export type TenantModuleFilter = 'all' | 'on' | 'off'

/**
 * 搜索和开通状态筛选保留命中的页面与上级目录，目录名命中时包含其下页面
 * @param nodes 完整的可分配菜单树
 * @param selected 当前勾选集合
 * @param keyword 搜索词
 * @param filter 开通状态
 * @param menuName 按当前语言读取菜单名称
 * @returns 命中节点集合，没有筛选时返回 null
 */
export function filterTenantMenuIds(
  nodes: TenantModuleNode[],
  selected: Set<string>,
  keyword: string,
  filter: TenantModuleFilter,
  menuName: (node: TenantModuleNode) => string,
): Nullable<Set<string>> {
  const text = keyword.trim().toLowerCase()

  if (!text && filter === 'all')
    return null

  const ids = new Set<string>()

  /**
   * 收集符合搜索词与状态的页面路径
   * @param items 当前层级
   * @param ancestors 上级目录路径
   * @param nameMatched 上级名称是否命中
   */
  const walk = (items: TenantModuleNode[], ancestors: string[], nameMatched: boolean) => {
    for (const node of items) {
      // 1. 目录名称匹配时将结果传给下级，让目录下的页面也参与状态筛选
      const matched = nameMatched || !text || [
        menuName(node),
        node.name,
      ]
        .some(name => name.toLowerCase().includes(text))

      // 2. 目录继续向下查找，只对叶子页面检查是否已开通
      if (node.children.length > 0) {
        walk(node.children, [...ancestors, node.id], matched)
        continue
      }

      // 3. 页面同时符合名称和开通状态时，保留页面及其上级目录路径
      if (matched && (filter === 'all' || (filter === 'on') === selected.has(node.id))) {
        ancestors.forEach(id => ids.add(id))
        ids.add(node.id)
      }
    }
  }

  walk(nodes, [], false)
  return ids
}

/** 概览页按一级菜单分组，告诉管理员这个租户开了多少功能 */
export interface TenantModuleDistribution {
  id: string
  name: string
  icon?: string
  selected: number
  total: number
  modules: string[]
}

/** 勾选运算用的索引：按 id 找节点、找父级、找整棵子树，避免每次操作都遍历全树 */
export interface TenantModuleIndex {
  assignableIds: Set<string>
  nodeById: Map<string, TenantModuleNode>
  parentById: Map<string, Nullable<string>>
  subtreeIdsById: Map<string, string[]>
}

/**
 * 读取菜单可用范围；后端未返回时按空范围处理
 *
 * @param node 后端菜单节点
 * @returns 菜单可用范围列表，未返回时为空数组
 */
function readDomains(node: SysMenuResult): number[] {
  return node.domains ?? []
}

/**
 * 从后端菜单节点中筛选租户模块树所需字段
 *
 * @param node 后端菜单节点
 * @param children 已转换完成的子节点列表
 * @returns 模块开通树使用的精简节点
 */
function toTenantModuleNode(node: SysMenuResult, children: TenantModuleNode[]): TenantModuleNode {
  return {
    id: node.id,
    name: node.name,
    i18nKey: node.i18nKey,
    type: node.type,
    icon: node.icon,
    domains: readDomains(node),
    children,
  }
}

/**
 * 从平台菜单里挑出能给租户用的目录和页面；按钮权限不在租户开通这一步单独勾
 *
 * @param nodes 平台完整菜单树
 * @returns 只含可分配目录与页面的租户模块树
 */
export function buildAssignableTree(nodes: SysMenuResult[]): TenantModuleNode[] {
  const result: TenantModuleNode[] = []

  for (const node of nodes) {
    if (isMenuButton(node.type)) {
      continue
    }

    const children = buildAssignableTree(node.children ?? [])

    if (isTenantAssignable(readDomains(node))) {
      result.push(toTenantModuleNode(node, children))
    }
    else {
      result.push(...children)
    }
  }

  return result
}

/**
 * 将可分配菜单树展开成列表，供数量统计、校验和提交排序复用
 *
 * @param nodes 可分配菜单树
 * @returns 深度优先顺序的平铺节点列表
 */
export function flattenAssignableNodes(nodes: TenantModuleNode[]): TenantModuleNode[] {
  const result: TenantModuleNode[] = []

  /**
   * 递归收集可分配模块的深度优先顺序
   * @param items 当前层级的可分配模块
   */
  const walk = (items: TenantModuleNode[]) => {
    for (const item of items) {
      result.push(item)
      walk(item.children)
    }
  }

  walk(nodes)
  return result
}

/**
 * 收集某个目录自身及其全部下级菜单 ID
 *
 * @param node 目录节点
 * @returns 含自身在内的整棵子树 id 列表
 */
function collectSubtreeIds(node: TenantModuleNode): string[] {
  const result: string[] = []

  /**
   * 递归收集当前模块及其全部后代节点 ID
   * @param item 当前正在遍历的模块节点
   */
  const walk = (item: TenantModuleNode) => {
    result.push(item.id)
    for (const child of item.children) {
      walk(child)
    }
  }

  walk(node)
  return result
}

/**
 * 构建菜单 ID、父子关系和子树 ID 索引，避免勾选时反复遍历整棵树
 *
 * @param nodes 可分配菜单树
 * @returns 勾选运算用的索引
 */
export function buildTenantModuleIndex(nodes: TenantModuleNode[]): TenantModuleIndex {
  const nodeById = new Map<string, TenantModuleNode>()

  const parentById = new Map<string, Nullable<string>>()

  const subtreeIdsById = new Map<string, string[]>()

  /**
   * 遍历模块树并建立节点、父节点和子树索引
   * @param items 当前层级的可分配模块
   * @param parentId 当前层级的父菜单 ID
   */
  const walk = (items: TenantModuleNode[], parentId: Nullable<string>) => {
    for (const item of items) {
      nodeById.set(item.id, item)
      parentById.set(item.id, parentId)
      subtreeIdsById.set(item.id, collectSubtreeIds(item))
      walk(item.children, item.id)
    }
  }

  walk(nodes, null)

  return {
    assignableIds: new Set(nodeById.keys()),
    nodeById,
    parentById,
    subtreeIdsById,
  }
}

/**
 * 判断目录下是否仍有已开通页面，用于取消勾选后保留必要父级入口
 *
 * @param node 待检查的目录节点
 * @param selection 当前勾选的菜单 id 集合
 * @returns 下级仍有已勾选页面时返回 true
 */
function hasSelectedDescendant(node: TenantModuleNode, selection: Set<string>): boolean {
  return node.children.some(child => selection.has(child.id) || hasSelectedDescendant(child, selection))
}

/**
 * 取消一个页面后向上检查目录：目录下仍有已开通页面时保留目录，否则一并取消
 *
 * @param selection 当前勾选集合，会被原地增删
 * @param index 菜单树索引
 * @param fromId 从哪个目录开始向上回溯，传 null 表示不处理
 */
export function reconcileAncestors(selection: Set<string>, index: TenantModuleIndex, fromId: Nullable<string>) {
  let currentId = fromId

  while (currentId) {
    const node = index.nodeById.get(currentId)

    if (!node) {
      return
    }

    if (hasSelectedDescendant(node, selection)) {
      selection.add(node.id)
    }
    else {
      selection.delete(node.id)
    }

    currentId = index.parentById.get(currentId) ?? null
  }
}

/**
 * 后端可能返回已不对租户开放的菜单 ID
 * 展示和保存前先移除这些 ID，再补齐页面所属目录
 *
 * @param selection 原始勾选集合，不会被修改
 * @param index 菜单树索引
 * @returns 清洗后的新集合
 */
export function normalizeSelection(selection: Set<string>, index: TenantModuleIndex): Set<string> {
  const normalized = new Set<string>()

  for (const id of selection) {
    if (index.assignableIds.has(id)) {
      normalized.add(id)
    }
  }

  for (const id of Array.from(normalized)) {
    reconcileAncestors(normalized, index, index.parentById.get(id) ?? null)
  }

  return normalized
}

/**
 * 提交前发现不可分配菜单时输出开发诊断信息，用户提示由调用处负责
 *
 * @param invalidIds 不能分配给当前租户的菜单 ID 列表
 */
function reportInvalidSelection(invalidIds: string[]) {
  console.error(t('page.system.tenant.moduleInvalidSelectionLog'), invalidIds)
}

/**
 * 这个接口按完整列表覆盖，不是只提交本次改动
 * 未传的菜单会关闭，相关租户角色权限也会被清掉
 *
 * @param selection 当前勾选的菜单 id 集合
 * @param assignablePool 可分配菜单的平铺列表，提交顺序以它为准
 * @returns 按可分配顺序排列的菜单 id 数组
 */
export function buildActivatePayload(
  selection: Set<string>,
  assignablePool: TenantModuleNode[],
): string[] {
  const assignableIds = new Set(assignablePool.map(node => node.id))

  const invalidIds = Array.from(selection).filter(id => !assignableIds.has(id))

  if (invalidIds.length > 0) {
    reportInvalidSelection(invalidIds)
    throw new Error(t('page.system.tenant.moduleInvalidSelection'))
  }

  return assignablePool
    .filter(node => selection.has(node.id))
    .map(node => node.id)
}
