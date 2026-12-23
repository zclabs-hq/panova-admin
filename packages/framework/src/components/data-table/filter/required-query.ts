import type { I18nFn } from '@panova/framework/locales'
import type { FilterGroup, FilterNode, FilterRule, TableFilterFieldResult } from '@panova/framework/service/api'
import type { FilterGroupDraft } from './types'
import { FILTER_EXPRESSION_LOGIC, FILTER_EXPRESSION_NODE_TYPE } from '@panova/framework/enums'
import { createGroupDraft, createRule, serializeDraft, toDraft } from './draft'
import { cloneFilterPayload } from './filter-payload'
import { operatorNeedsValue } from './operators'
import { createEmptyFilter, findRootFieldRule } from './tree'
import { validateDraft } from './validation'

/**
 * 必备字段必须是根 AND 的直接规则；已有 OR 表达式整体保留为子组
 * @param filter 当前筛选表达式
 * @param fields 当前可用字段配置
 * @param fallback 恢复必备规则时参考的旧表达式
 */
export function mergeRequiredFilter(
  filter: FilterGroup | undefined,
  fields: TableFilterFieldResult[],
  fallback?: FilterGroup,
): FilterGroup | undefined {
  // 1. 读取必备字段；没有必备字段时只复制原条件
  const required = fields.filter(field => field.queryRequired)

  if (required.length === 0) {
    return cloneFilterPayload(filter)
  }

  // 2. 在副本上准备根 AND 分组，已有 OR 条件作为完整子组保留
  const base = filter == null
    ? createEmptyFilter()
    : cloneFilterPayload(filter)

  const root: FilterGroup = base.logic === FILTER_EXPRESSION_LOGIC.AND
    ? base
    : {
        nodeType: FILTER_EXPRESSION_NODE_TYPE.GROUP,
        logic: FILTER_EXPRESSION_LOGIC.AND,
        children: [base],
      }

  // 3. 补齐根分组中缺失的必备规则，优先沿用旧条件，再使用字段默认值
  for (const field of required) {
    if (findRootFieldRule(root, field.fieldKey) != null) {
      continue
    }

    const preserved = findRootFieldRule(fallback, field.fieldKey)

    // 旧条件有值或该字段没有默认值时优先保留旧操作符
    const usePreserved = preserved != null
      && (!operatorNeedsValue(preserved.operator) || preserved.value !== undefined || field.defaultValue === undefined)

    root.children.push(!usePreserved
      ? serializeDraft(createRule(field))
      : cloneFilterPayload(preserved))
  }

  return root
}

/**
 * 在已有草稿中补规则时保留原节点键，校验焦点仍能对应当前控件
 * @param draft 当前编辑草稿及其稳定节点键
 * @param fields 当前可用字段配置
 */
export function mergeRequiredDraft(draft: FilterGroupDraft, fields: TableFilterFieldResult[]): FilterGroupDraft {
  const merged = mergeRequiredFilter(serializeDraft(draft), fields)

  if (merged == null || merged.logic === FILTER_EXPRESSION_LOGIC.OR) {
    return draft
  }

  const next = cloneFilterPayload(draft)

  // 只给新增规则分配新的编辑键
  const added = merged.children.slice(draft.logic === FILTER_EXPRESSION_LOGIC.AND
    ? draft.children.length
    : 1).map(child => toDraft(child))

  if (draft.logic === FILTER_EXPRESSION_LOGIC.AND) {
    next.children.push(...added)
    return next
  }

  const root = createGroupDraft()

  root.children = [next, ...added]
  return root
}

/**
 * 只保留已有的查询必备规则，供模式切换时恢复
 * @param filter 当前筛选表达式
 * @param fields 当前可用字段配置
 */
export function requiredOnlyFilter(filter: FilterGroup | undefined, fields: TableFilterFieldResult[]): FilterGroup | undefined {
  const children = fields
    .filter(field => field.queryRequired)
    .map(field => findRootFieldRule(filter, field.fieldKey))
    .filter((rule): rule is FilterRule => rule != null)
    .map(rule => cloneFilterPayload(rule))

  return children.length === 0
    ? undefined
    : { nodeType: FILTER_EXPRESSION_NODE_TYPE.GROUP, logic: FILTER_EXPRESSION_LOGIC.AND, children }
}

/**
 * 基础模式只对必备字段沿用高级模式的当前操作符
 * @param field 当前基础栏字段配置
 * @param filter 高级模式的当前筛选表达式
 */
export function basicOperatorForField(field: TableFilterFieldResult, filter: FilterGroup | undefined) {
  return field.queryRequired
    ? (findRootFieldRule(filter, field.fieldKey)?.operator ?? field.defaultOperator)
    : field.defaultOperator
}

/**
 * 返回第一条缺失或不完整的查询必备字段
 * @param filter 当前筛选表达式
 * @param fields 当前可用字段配置
 * @param t 生成校验文案的翻译函数
 */
export function missingRequiredField(filter: FilterGroup | undefined, fields: TableFilterFieldResult[], t: I18nFn) {
  for (const field of fields.filter(item => item.queryRequired)) {
    // 必备字段必须位于根 AND 分组
    const rule = findRootFieldRule(filter, field.fieldKey)

    if (rule == null || validateDraft(toDraft({
      nodeType: FILTER_EXPRESSION_NODE_TYPE.GROUP,
      logic: FILTER_EXPRESSION_LOGIC.AND,
      children: [rule],
    }), fields, t).length > 0) {
      return field
    }
  }
  return undefined
}

/**
 * 判断子树中是否含查询必备规则，禁止误删整个分组
 * @param node 待检查的筛选子树
 * @param fields 当前可用字段配置
 */
export function containsRequiredRule(node: FilterNode, fields: TableFilterFieldResult[]): boolean {
  const requiredKeys = new Set(fields.filter(field => field.queryRequired).map(field => field.fieldKey))

  /**
   * 递归检查当前节点及其子节点
   * @param current 当前筛选节点
   */
  function visit(current: FilterNode): boolean {
    return current.nodeType === FILTER_EXPRESSION_NODE_TYPE.RULE
      ? requiredKeys.has(current.fieldKey)
      : current.children.some(visit)
  }
  return visit(node)
}
