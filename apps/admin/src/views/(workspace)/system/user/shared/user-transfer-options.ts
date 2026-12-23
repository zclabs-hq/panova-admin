import type { SysDeptTreeResult, SysOrgTreeResult, UserContextNode } from '@panova/framework/service/api'
import type { TransferOptionValue, TreeTransferOption } from '@panova/ui/components/ui-ext/transfer'
import type { UserContextFormValues } from './user-context'
import { collectExpandableIds, filterTree } from '@panova/utils/tree'
import { klona } from 'klona/json'
import { buildPositionCompositeKey } from '@/views/(shared)/system/user'
import { flattenOrgTree } from '@/views/(workspace)/system/org'

export {
  buildPositionCompositeKey,
  parsePositionCompositeKey,
} from '@/views/(shared)/system/user'

/** 组织分组占位节点的 ID 前缀 */
const ORG_SKELETON_PREFIX = 'org-skeleton:'

/** 部门分组占位节点的 ID 前缀 */
const DEPT_SKELETON_PREFIX = 'dept-skeleton:'

/**
 * 克隆用户归属配置表单值，保证每次变更都有新的引用，方便 Vue 触发更新
 *
 * @param value 当前用户归属表单值
 * @returns 内容相同但引用不同的新表单值
 */
export function cloneUserContextFormValues(value: UserContextFormValues): UserContextFormValues {
  return klona(value)
}

/**
 * 把穿梭框返回的值统一转成后端 ID 字符串
 *
 * @param values 穿梭框返回的选中值
 * @returns 后端 ID 字符串
 */
export function toStringIds(values: TransferOptionValue[]): string[] {
  return values.map(String)
}

/**
 * 把组织/部门这类带 id、name、code 的树节点递归映射成穿梭框选项
 *
 * @param node 树节点，children 会一并递归转换
 * @returns 包含全部下级节点的穿梭框选项
 */
function mapSysTreeNodeToTransferOption<T extends { id: string, name: string, code: string, children?: T[] }>(
  node: T,
): TreeTransferOption {
  return {
    value: node.id,
    label: node.name,
    subLabel: node.code,
    children: (node.children ?? []).map(mapSysTreeNodeToTransferOption),
  }
}

/**
 * 建立组织 ID 与名称的对应关系，供部门和岗位可选项显示组织分组
 *
 * @param orgTree 组织列表
 * @returns 组织 ID 到组织名称的对应表
 */
export function buildOrgIdNameMap(orgTree: SysOrgTreeResult[]): Map<string, string> {
  const expandedIds = collectExpandableIds(orgTree)

  const orgRows = flattenOrgTree(orgTree, expandedIds)

  return new Map(orgRows.map(row => [row.node.id, row.node.name]))
}

/**
 * 按原有层级生成组织可选项，交给 `TreeOptionTransfer` 显示
 *
 * @param orgTree 组织列表
 * @returns 保留原有层级的组织可选项
 */
export function buildOrgTreeTransferOptions(orgTree: SysOrgTreeResult[]): TreeTransferOption[] {
  return orgTree.map(mapSysTreeNodeToTransferOption)
}

/**
 * 按已选组织分组生成部门可选项
 * 组织节点只做分组标题，真正能勾选的是它下面的部门节点
 *
 * @param args 完整部门树、已选组织 id 与组织名索引；未选组织时返回空列表
 * @param args.deptTree 完整部门树
 * @param args.orgIds 当前已选的组织 ID
 * @param args.orgNameMap 组织 ID 与名称的索引
 * @returns 按已选组织分组的部门可选项
 */
export function buildDeptTreeTransferOptions(args: {
  deptTree: SysDeptTreeResult[]
  orgIds: string[]
  orgNameMap: Map<string, string>
}): TreeTransferOption[] {
  const { deptTree, orgIds, orgNameMap } = args

  if (orgIds.length === 0)
    return []

  const result: TreeTransferOption[] = []

  for (const orgId of orgIds) {
    const subtree = filterTree<SysDeptTreeResult>(deptTree, node => node.orgId === orgId)

    if (subtree.length === 0)
      continue

    result.push({
      value: `${ORG_SKELETON_PREFIX}${orgId}`,
      label: orgNameMap.get(orgId) ?? orgId,
      disabled: true,
      children: subtree.map(mapSysTreeNodeToTransferOption),
    })
  }
  return result
}

/**
 * 部门展开集合：命中已选部门时纳入其全部子孙，未命中节点仅继续向下遍历
 *
 * @param args 完整部门树与已选部门 id；岗位候选按这个集合决定挂在哪些部门下
 * @param args.deptTree 完整部门树
 * @param args.selectedDeptIds 当前已选的部门 ID
 * @returns 已选部门及其所有下级部门的 ID
 */
export function buildExpandedDeptIdSet(args: {
  deptTree: SysDeptTreeResult[]
  selectedDeptIds: string[]
}): Set<string> {
  // 1. 用已选部门 ID 识别要收集的子树，没有选择时直接返回空集合
  const selectedDeptIdSet = new Set(args.selectedDeptIds.map(String))

  if (selectedDeptIdSet.size === 0)
    return new Set()

  const result = new Set<string>()

  const stack: SysDeptTreeResult[] = [...args.deptTree]

  while (stack.length > 0) {
    const node = stack.pop()

    if (!node)
      continue

    const id = String(node.id)

    if (selectedDeptIdSet.has(id)) {
      // 2. 命中已选部门后收集整棵子树，之后不再从外层重复遍历这些下级
      const collectStack: SysDeptTreeResult[] = [node]

      while (collectStack.length > 0) {
        const current = collectStack.pop()

        if (!current)
          continue
        result.add(String(current.id))
        for (const child of current.children ?? []) {
          collectStack.push(child)
        }
      }
      continue
    }

    // 3. 未命中时继续向下查找，深层已选部门仍可独立纳入结果
    if (node.children?.length) {
      stack.push(...node.children)
    }
  }

  return result
}

/**
 * 按组织、部门分组生成岗位选项，仅岗位叶子可选，空分支隐藏
 *
 * @param args 部门树、已选组织、部门展开集合、岗位候选和组织名索引
 * 没有可挂岗位的分支整体隐藏
 * @param args.deptTree 完整部门树
 * @param args.orgIds 当前已选的组织 ID
 * @param args.expandedDeptIdSet 可以展示岗位的部门 ID 集合
 * @param args.positions 可供选择的岗位列表
 * @param args.orgNameMap 组织 ID 与名称的索引
 * @returns 按组织和部门分组的岗位可选项
 */
export function buildPositionTreeTransferOptions(args: {
  deptTree: SysDeptTreeResult[]
  orgIds: string[]
  expandedDeptIdSet: Set<string>
  positions: UserContextNode[]
  orgNameMap: Map<string, string>
}): TreeTransferOption[] {
  const { deptTree, orgIds, expandedDeptIdSet, positions, orgNameMap } = args

  if (orgIds.length === 0 || expandedDeptIdSet.size === 0)
    return []

  // 1. 按已展开的可见部门过滤岗位并分组索引
  const positionsByDept = new Map<string, UserContextNode[]>()

  for (const node of positions) {
    if (!node.deptId)
      continue

    const deptId = String(node.deptId)

    if (!expandedDeptIdSet.has(deptId))
      continue

    const list = positionsByDept.get(deptId)

    if (list)
      list.push(node)
    else
      positionsByDept.set(deptId, [node])
  }

  // 2. 递归构造部门子树，仅保留包含可选岗位的部门并挂载岗位叶子节点
  /**
   * 为有可选岗位的部门生成层级节点
   * @param node 当前部门及其子节点
   */
  const mapDeptForPosition = (node: SysDeptTreeResult): Nullable<TreeTransferOption> => {
    const id = String(node.id)

    const children: TreeTransferOption[] = (node.children ?? [])
      .map(child => mapDeptForPosition(child))
      .filter((v): v is TreeTransferOption => Boolean(v))

    if (expandedDeptIdSet.has(id)) {
      // 只显示已选部门及其下级部门里的岗位
      children.push(
        ...(positionsByDept.get(id) ?? []).map(position => ({
          value: buildPositionCompositeKey(String(position.id), String(position.deptId ?? '')),
          label: position.name,
        })),
      )
    }

    if (children.length === 0)
      return null

    return {
      value: `${DEPT_SKELETON_PREFIX}${node.id}`,
      label: node.name,
      subLabel: node.code,
      disabled: true,
      children,
    }
  }

  // 3. 按已选组织顺序包裹不可选骨架节点，剔除无岗位的组织
  return orgIds.flatMap((orgId) => {
    const subtree = filterTree<SysDeptTreeResult>(deptTree, node => node.orgId === orgId)

    const deptNodes = subtree
      .map(dept => mapDeptForPosition(dept))
      .filter((v): v is TreeTransferOption => Boolean(v))

    if (deptNodes.length === 0)
      return []

    return [
      {
        value: `${ORG_SKELETON_PREFIX}${orgId}`,
        label: orgNameMap.get(orgId) ?? orgId,
        disabled: true,
        children: deptNodes,
      },
    ]
  })
}
