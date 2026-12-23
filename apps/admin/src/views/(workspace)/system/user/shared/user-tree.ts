import type { SysDeptTreeResult } from '@panova/framework/service/api'
import type { FlatTreeNode } from '@panova/utils/tree'
import {
  findTreeNode,
  flattenTreeWithContext,
  getTreeIndentClass,
} from '@panova/utils/tree'

/** 部门树展平节点，供 Popover 级联下拉渲染 */
export type FlatDeptNode = FlatTreeNode<SysDeptTreeResult>

export { getTreeIndentClass }

/**
 * 全展平部门树（搜索框内不折叠）
 *
 * @param nodes 要展开的部门树
 * @returns 包含全部层级的部门节点
 */
export function flattenDeptTree(nodes: SysDeptTreeResult[]): FlatDeptNode[] {
  return flattenTreeWithContext<SysDeptTreeResult>(nodes)
}

/**
 * 在部门树中按 id 查找节点
 *
 * @param nodes 待查找的部门树
 * @param id 目标部门 id
 * @returns 对应的部门；找不到时返回 null
 */
export function findDeptNode(nodes: SysDeptTreeResult[], id: string): Nullable<SysDeptTreeResult> {
  return findTreeNode(nodes, node => node.id === id)
}
