import type { SysOrgTreeResult } from '@panova/framework/service/api'
import type { FlatTreeNode } from '@panova/utils/tree'
import { Building, BuildingComplex, GitBranch } from '@lucide/vue'
import { ORG_TYPE } from '@panova/framework/enums'
import { filterTree, findTreeNode, flattenTreeWithContext } from '@panova/utils/tree'

/** 组织树展平节点 */
export type FlatOrgNode = FlatTreeNode<SysOrgTreeResult>

/** 顶级组织和顶级部门的 parentId，与后端存储的根节点取值一致 */
export const ROOT_PARENT_ID = '0'

/**
 * 将组织树按展开状态展平为一维数组，折叠节点的子树整体跳过，用于左侧组织面板渲染
 *
 * @param nodes 完整的组织树
 * @param expanded 已展开节点的 id 集合，不在集合中的节点不展开子树
 * @returns 左侧组织面板渲染用的扁平节点列表
 */
export function flattenOrgTree(nodes: SysOrgTreeResult[], expanded: Set<string>): FlatOrgNode[] {
  return flattenTreeWithContext<SysOrgTreeResult>(nodes, {
    shouldDescend: node => expanded.has(node.id),
  })
}

/**
 * 在组织树中按 id 查找节点，找不到时返回 null
 *
 * @param nodes 待查找的组织树
 * @param id 目标组织 id
 * @returns 命中的组织节点，找不到时为 null
 */
export function findOrgNode(nodes: SysOrgTreeResult[], id: string): Nullable<SysOrgTreeResult> {
  return findTreeNode(nodes, node => node.id === id)
}

/**
 * 按关键字过滤组织树，匹配名称、编码和简称
 * 命中节点的所有上级都会保留，树形结构不会断开
 *
 * @param nodes 完整的组织树
 * @param keyword 搜索关键字，空白串时原样返回
 * @returns 保留命中节点及其上级的新树
 */
export function filterOrgTree(nodes: SysOrgTreeResult[], keyword: string): SysOrgTreeResult[] {
  const normalized = keyword.trim().toLowerCase()

  if (!normalized)
    return nodes
  return filterTree(nodes, node => `${node.name}${node.code}${node.abbr ?? ''}`.toLowerCase().includes(normalized))
}

/**
 * 组织树节点的图标：集团、子公司和其他组织各用一种，组织管理和用户管理的组织树共用
 *
 * @param node 组织树节点
 * @returns 节点前显示的图标组件
 */
export function getOrgNodeIcon(node: Pick<SysOrgTreeResult, 'orgType'>) {
  if (node.orgType === ORG_TYPE.GROUP) {
    return BuildingComplex
  }
  if (node.orgType === ORG_TYPE.SUBSIDIARY) {
    return Building
  }
  return GitBranch
}
