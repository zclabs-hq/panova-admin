import type { FilterGroup, FilterRule } from '@panova/framework/service/api'
import type { FilterDraftIssue, FilterNodeDraft } from './types'
import { FILTER_EXPRESSION_LOGIC, FILTER_EXPRESSION_NODE_TYPE } from '@panova/framework/enums'
import { cloneFilterPayload } from './filter-payload'

/** 创建空的根筛选分组 */
export function createEmptyFilter(): FilterGroup {
  return { nodeType: FILTER_EXPRESSION_NODE_TYPE.GROUP, logic: FILTER_EXPRESSION_LOGIC.AND, children: [] }
}

/**
 * 把空根分组转换为未启用筛选
 * @param group 待转换的筛选根分组
 */
export function normalizeFilter(group: FilterGroup): FilterGroup | undefined {
  return group.children.length === 0
    ? undefined
    : cloneFilterPayload(group)
}

/**
 * 在根 AND 分组中按字段覆盖或追加一条规则
 * @param current 当前根筛选分组
 * @param rule 要覆盖或追加的规则
 */
export function upsertRootFieldRule(
  current: FilterGroup | undefined,
  rule: FilterRule,
): FilterGroup {
  // 1. 确保根分组为 AND，已有 OR 条件整体保留，避免新增规则改变原条件的含义
  if (current == null) {
    return {
      nodeType: FILTER_EXPRESSION_NODE_TYPE.GROUP,
      logic: FILTER_EXPRESSION_LOGIC.AND,
      children: [
        cloneFilterPayload(rule),
      ],
    }
  }

  if (current.logic !== FILTER_EXPRESSION_LOGIC.AND) {
    return {
      nodeType: FILTER_EXPRESSION_NODE_TYPE.GROUP,
      logic: FILTER_EXPRESSION_LOGIC.AND,
      children: [
        cloneFilterPayload(current),
        cloneFilterPayload(rule),
      ],
    }
  }

  // 2. 复制子节点后只覆盖根层的同字段规则，找不到时追加，原表达式不变
  const children = current.children.map(child => cloneFilterPayload(child))

  const index = children.findIndex(child => child.nodeType === FILTER_EXPRESSION_NODE_TYPE.RULE && child.fieldKey === rule.fieldKey)

  if (index >= 0) {
    children[index] = cloneFilterPayload(rule)
  }
  else {
    children.push(cloneFilterPayload(rule))
  }

  return { nodeType: FILTER_EXPRESSION_NODE_TYPE.GROUP, logic: FILTER_EXPRESSION_LOGIC.AND, children }
}

/**
 * 从根 AND 分组中移除指定字段的规则
 * @param current 当前根筛选分组
 * @param fieldKey 要移除的字段键
 */
export function removeRootFieldRule(
  current: FilterGroup | undefined,
  fieldKey: string,
): FilterGroup | undefined {
  if (current == null || current.logic !== FILTER_EXPRESSION_LOGIC.AND) {
    return current == null
      ? undefined
      : cloneFilterPayload(current)
  }
  return normalizeFilter({
    nodeType: FILTER_EXPRESSION_NODE_TYPE.GROUP,
    logic: FILTER_EXPRESSION_LOGIC.AND,
    children: current.children
      .filter(child => !(child.nodeType === FILTER_EXPRESSION_NODE_TYPE.RULE && child.fieldKey === fieldKey))
      .map(child => cloneFilterPayload(child)),
  })
}

/**
 * 读取根 AND 分组中指定字段的规则
 * @param current 当前根筛选分组
 * @param fieldKey 要查找的字段键
 */
export function findRootFieldRule(
  current: FilterGroup | undefined,
  fieldKey: string,
): FilterRule | undefined {
  if (current?.logic !== FILTER_EXPRESSION_LOGIC.AND) {
    return undefined
  }

  const node = current.children.find(child => child.nodeType === FILTER_EXPRESSION_NODE_TYPE.RULE && child.fieldKey === fieldKey)

  return node?.nodeType === FILTER_EXPRESSION_NODE_TYPE.RULE
    ? node
    : undefined
}

/**
 * 按前端键递归查找草稿节点，同时给出节点层级，根分组为 1
 * @param root 草稿根节点
 * @param key 目标节点的前端稳定键
 * @param depth 当前递归深度，根分组从 1 开始
 */
export function locateNode(
  root: FilterNodeDraft,
  key: string,
  depth = 1,
): { node: FilterNodeDraft, depth: number } | undefined {
  if (root.key === key) {
    return { node: root, depth }
  }
  if (root.nodeType !== FILTER_EXPRESSION_NODE_TYPE.GROUP) {
    return undefined
  }
  for (const child of root.children) {
    const found = locateNode(child, key, depth + 1)

    if (found != null) {
      return found
    }
  }
  return undefined
}

/**
 * 按前端键递归查找草稿节点
 * @param root 草稿根节点
 * @param key 目标节点的前端稳定键
 */
export function findNode(root: FilterNodeDraft, key: string): FilterNodeDraft | undefined {
  return locateNode(root, key)?.node
}

/**
 * 按前端键删除规则或非根分组
 * @param root 草稿根节点
 * @param key 待删除节点的前端稳定键
 */
export function removeNodeByKey(root: FilterNodeDraft, key: string): boolean {
  if (root.nodeType !== FILTER_EXPRESSION_NODE_TYPE.GROUP) {
    return false
  }

  const index = root.children.findIndex(child => child.key === key)

  if (index >= 0) {
    root.children.splice(index, 1)
    return true
  }
  return root.children.some(child => removeNodeByKey(child, key))
}

/**
 * 从后端高级筛选编译错误中解析节点路径，并映射到当前草稿的稳定键
 * 仅接受以 `filter` 开头、由 children 下标组成的完整路径，避免误处理普通查询错误
 * @param root 当前草稿根节点
 * @param message 后端返回的筛选错误文本
 */
export function filterErrorMessage(
  root: FilterNodeDraft,
  message: string,
): FilterDraftIssue | undefined {
  const match = /^(filter(?:\.children\[\d+\])*)[：:]([\s\S]+)$/u.exec(message.trim())

  const path = match?.[1]

  const detail = match?.[2]?.trim()

  if (path == null || detail == null || detail.length === 0) {
    return undefined
  }

  let node = root
  for (const indexMatch of path.matchAll(/\.children\[(\d+)\]/gu)) {
    const index = Number(indexMatch[1])

    if (!Number.isSafeInteger(index) || node.nodeType !== FILTER_EXPRESSION_NODE_TYPE.GROUP) {
      return undefined
    }

    const child = node.children[index]

    if (child == null) {
      return undefined
    }
    node = child
  }
  return { key: node.key, path, message: detail }
}
