/** 树节点的最小结构：子节点放在 `children` 字段，叶子节点可以不带或为空 */
export interface TreeBranch<T> {
  children?: Nullish<T[]>
}

/**
 * 遍历树时提供给回调函数的节点信息
 */
export interface TreeNodeContext<T> {
  /** 父节点 */
  parent: Nullable<T>
  /** 当前层级 */
  level: number
  /** 是否有子节点 */
  hasChildren: boolean
}

/**
 * 深度优先查找首个命中节点
 * @param tree 树形数组
 * @param predicate 命中条件
 * @returns 首个命中的节点，找不到返回 null
 */
export function findTreeNode<T extends TreeBranch<T>>(
  tree: T[],
  predicate: (node: T) => boolean,
): Nullable<T> {
  for (const node of tree) {
    if (predicate(node)) {
      return node
    }

    const children = node.children

    if (children && children.length > 0) {
      const hit = findTreeNode(children, predicate)

      if (hit) {
        return hit
      }
    }
  }
  return null
}

/**
 * 扁平树节点结构
 */
export interface FlatTreeNode<T> extends TreeNodeContext<T> {
  /** 原始节点 */
  node: T
}

/** 带名称的树节点，可用于组织、部门等层级下拉 */
export interface NamedTreeNode {
  id: string
  name: string
  children?: NamedTreeNode[]
}

/** 展开后的带名称节点，路径由祖先名称和自身名称拼成 */
export interface NamedTreePath {
  id: string
  name: string
  path: string
}

/** 带完整层级路径的树节点选项 */
export interface NamedTreeOption {
  label: string
  value: string
  searchText: string
}

/**
 * 深度优先展开带名称的树，每个节点带上从根开始的名称路径，用于区分不同上级下的同名节点
 *
 * @param nodes 树节点
 * @param rootPath 根层节点之前的路径，如部门树前的组织名称；为空时从节点自身开始
 * @param separator 层级名称分隔符
 * @returns 深度优先排列的节点
 */
export function flattenNamedTreePaths<T extends NamedTreeNode>(
  nodes: T[],
  rootPath = '',
  separator = ' / ',
): NamedTreePath[] {
  const result: NamedTreePath[] = []

  /**
   * 深度遍历命名树，把祖先路径接到节点名称前
   * @param currentNodes 本层节点
   * @param prefix 祖先路径，根层为传入的起始路径
   */
  const walk = (currentNodes: NamedTreeNode[], prefix: string) => {
    for (const node of currentNodes) {
      const path = prefix.length === 0
        ? node.name
        : `${prefix}${separator}${node.name}`

      result.push({ id: node.id, name: node.name, path })
      walk(node.children ?? [], path)
    }
  }

  walk(nodes, rootPath)
  return result
}

/**
 * 展开后的节点转为下拉选项，显示和搜索都用完整层级路径
 *
 * @param paths 已展开、带路径的节点
 * @returns 下拉选项，顺序不变
 */
export function toNamedPathOptions(paths: NamedTreePath[]): NamedTreeOption[] {
  return paths.map(item => ({ label: item.path, value: item.id, searchText: item.path }))
}

/**
 * 把带名称的树转换为下拉选项，显示和搜索都用完整层级路径
 *
 * @param nodes 树节点
 * @param separator 层级名称分隔符
 * @returns 深度优先排列的下拉选项
 */
export function flattenNamedTreeOptions<T extends NamedTreeNode>(
  nodes: T[],
  separator = ' / ',
): NamedTreeOption[] {
  return toNamedPathOptions(flattenNamedTreePaths(nodes, '', separator))
}

/**
 * `flattenTree` 的配置项
 */
export interface FlattenTreeOptions<T> {
  /** 是否继续下钻当前子树 */
  shouldDescend?: (node: T, ctx: TreeNodeContext<T>) => boolean
}

/**
 * 把树摊平成一维数组，方便按顺序遍历或查找
 * @param tree 树形数组
 * @param mapper 节点转换函数；返回 null/undefined 表示跳过该节点，但不影响其子树继续下钻
 * @param options 下钻控制
 * @returns 按深度优先顺序排列的转换结果
 */
export function flattenTree<T extends TreeBranch<T>, R>(
  tree: T[],
  mapper: (node: T, ctx: TreeNodeContext<T>) => Nullish<R>,
  options?: FlattenTreeOptions<T>,
): R[] {
  const shouldDescend = options?.shouldDescend

  const result: R[] = []

  /**
   * 深度优先遍历节点，并为每个节点构造带层级和父节点信息的结果
   * @param nodes 本层待遍历节点
   * @param level 当前深度，根节点从零开始
   * @param parent 当前节点的直接父节点，根层为空
   */
  const walk = (nodes: T[], level: number, parent: Nullable<T>) => {
    for (const node of nodes) {
      const children = node.children ?? []

      const hasChildren = children.length > 0

      const ctx: TreeNodeContext<T> = { level, parent, hasChildren }

      const mapped = mapper(node, ctx)

      if (mapped != null) {
        result.push(mapped)
      }

      const descend = shouldDescend?.(node, ctx) ?? true

      if (hasChildren && descend) {
        walk(children, level + 1, node)
      }
    }
  }

  walk(tree, 0, null)
  return result
}

/**
 * 把树摊平成一维数组，并给每个节点带上层级和子节点信息
 * @param tree 树形数组
 * @param options 下钻控制
 * @returns 展开后的节点数组，每项都保留原节点和所在层级
 */
export function flattenTreeWithContext<T extends TreeBranch<T>>(
  tree: T[],
  options?: FlattenTreeOptions<T>,
): FlatTreeNode<T>[] {
  return flattenTree<T, FlatTreeNode<T>>(
    tree,
    (node, ctx) => ({ node, ...ctx }),
    options,
  )
}

/**
 * 按条件函数过滤树；命中节点的所有上级会一并保留，维持树形结构完整
 * @param tree 树形数组
 * @param predicate 命中条件，自身或任一后代命中的节点都会保留
 * @returns 过滤后的新树，节点为浅拷贝，不修改原树
 */
export function filterTree<T extends TreeBranch<T>>(
  tree: T[],
  predicate: (node: T) => boolean,
): T[] {
  const result: T[] = []

  for (const node of tree) {
    const children = filterTree(node.children ?? [], predicate)

    if (predicate(node) || children.length > 0) {
      result.push({ ...node, children })
    }
  }
  return result
}

/**
 * 收集所有带子节点的节点 id，作为树控件的可展开集合
 * @param nodes 树形数组，节点需带 `id`
 * @returns 所有带子节点的节点 id 集合
 */
export function collectExpandableIds<T extends { id: string } & TreeBranch<T>>(
  nodes: T[],
): Set<string> {
  const ids = new Set<string>()

  /**
   * 递归收集所有拥有子节点的树节点 ID
   * @param items 当前递归层的节点列表
   */
  const collect = (items: T[]) => {
    for (const item of items) {
      const children = item.children

      if (children && children.length > 0) {
        ids.add(item.id)
        collect(children)
      }
    }
  }

  collect(nodes)
  return ids
}

/**
 * 数据刷新后清理展开状态：只保留新树中仍可展开的节点 ID
 * @param current 当前已展开的节点 id 集合
 * @param nextExpandable 新数据中可展开的节点 id 集合
 * @returns 两个集合的交集，即仍然有效的展开 id
 */
export function retainExpandedIds<TId>(current: Set<TId>, nextExpandable: Set<TId>): Set<TId> {
  const retained = new Set<TId>()

  for (const id of current) {
    if (nextExpandable.has(id)) {
      retained.add(id)
    }
  }
  return retained
}

/** 树缩进白名单 class（Tailwind safelist，禁止运行时拼接 class 名） */
const TREE_INDENT_CLASSES: string[] = [
  'ml-0',
  'ml-3',
  'ml-6',
  'ml-9',
  'ml-12',
  'ml-15',
  'ml-18',
]

/** 层级无法匹配预设缩进时使用的样式 */
const TREE_INDENT_FALLBACK = 'ml-0'

/**
 * 根据层级返回对应的缩进 class
 * @param level 节点层级，从 0 开始
 * @returns 对应层级的缩进 class；层级超出范围时使用最小或最大值
 */
export function getTreeIndentClass(level: number): string {
  const max = TREE_INDENT_CLASSES.length - 1

  const normalized = Math.max(0, Math.min(max, level))

  return TREE_INDENT_CLASSES[normalized] ?? TREE_INDENT_FALLBACK
}
