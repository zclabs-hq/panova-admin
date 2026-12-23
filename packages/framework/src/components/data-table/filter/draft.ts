import type { I18nFn } from '@panova/framework/locales'
import type { FilterGroup, FilterNode, FilterRule, TableFilterFieldResult, TableSortRule } from '@panova/framework/service/api'
import type { FilterGroupDraft, FilterNodeDraft, FilterRuleDraft } from './types'
import { FILTER_DEFAULT_VALUE_MODE, FILTER_EXPRESSION_NODE_TYPE, FILTER_OPERATOR, FILTER_VALUE_KIND } from '@panova/framework/enums'
import { createRecentLocalDateRange } from '@panova/framework/lib/dayjs'
import { FILTER_RELATIVE_DAYS_MAX } from './constants'
import { cloneFilterPayload } from './filter-payload'
import { operatorNeedsValue } from './operators'
import { createEmptyFilter } from './tree'
import { validateDraft } from './validation'

// 节点键只服务当前前端会话，用递增序号保证同一页面内稳定且唯一
let nextKey = 0

/** 生成仅供前端编辑使用的节点键 */
function createKey() {
  nextKey += 1
  return `filter-${nextKey}`
}

/**
 * 把筛选分组转换为带稳定键的编辑草稿
 * @param node 原始筛选分组
 */
export function toDraft(node: FilterGroup): FilterGroupDraft
/**
 * 把筛选表达式转换为带稳定键的编辑草稿
 * @param node 原始筛选节点
 */
export function toDraft(node: FilterNode): FilterNodeDraft
export function toDraft(node: FilterNode): FilterNodeDraft {
  if (node.nodeType === FILTER_EXPRESSION_NODE_TYPE.GROUP) {
    return {
      nodeType: FILTER_EXPRESSION_NODE_TYPE.GROUP,
      logic: node.logic,
      children: node.children.map(child => toDraft(child)),
      key: createKey(),
    }
  }
  return {
    ...cloneFilterPayload(node),
    key: createKey(),
  }
}

/**
 * 移除编辑键并生成提交分组
 * @param node 带编辑键的筛选分组
 */
export function serializeDraft(node: FilterGroupDraft): FilterGroup
/**
 * 移除编辑键并生成提交规则
 * @param node 带编辑键的筛选规则
 */
export function serializeDraft(node: FilterRuleDraft): FilterRule
/**
 * 移除编辑键并生成提交表达式；空组必须在校验阶段明确拒绝
 * @param node 带编辑键的筛选节点
 */
export function serializeDraft(node: FilterNodeDraft): FilterNode
export function serializeDraft(node: FilterNodeDraft): FilterNode {
  if (node.nodeType === FILTER_EXPRESSION_NODE_TYPE.GROUP) {
    return {
      nodeType: FILTER_EXPRESSION_NODE_TYPE.GROUP,
      logic: node.logic,
      children: node.children.map(child => serializeDraft(child)),
    }
  }

  const rule: FilterRule = {
    nodeType: FILTER_EXPRESSION_NODE_TYPE.RULE,
    fieldKey: node.fieldKey,
    operator: node.operator,
  }

  if (operatorNeedsValue(node.operator) && node.value !== undefined) {
    rule.value = cloneFilterPayload(node.value)
  }
  return rule
}

/** 创建空的嵌套分组草稿 */
export function createGroupDraft(): FilterGroupDraft {
  return {
    ...createEmptyFilter(),
    key: createKey(),
    children: [],
  }
}

/**
 * 按字段默认值创建规则草稿
 * @param field 提供默认操作符和值的字段配置
 */
export function createRule(field: TableFilterFieldResult): FilterRuleDraft {
  return {
    nodeType: FILTER_EXPRESSION_NODE_TYPE.RULE,
    fieldKey: field.fieldKey,
    operator: field.defaultOperator,
    ...(field.defaultValue === undefined
      ? {}
      : {
          value: defaultFilterValue(field),
        }),
    key: createKey(),
  }
}

/** 创建尚未选择字段的规则草稿，供空态点击后立刻打开字段选择 */
export function createEmptyRule(): FilterRuleDraft {
  return {
    nodeType: FILTER_EXPRESSION_NODE_TYPE.RULE,
    fieldKey: '',
    operator: FILTER_OPERATOR.EQ,
    key: createKey(),
  }
}

/**
 * 把字段默认值转成可执行值；相对日期范围在业务页面加载时解析
 * @param field 包含默认值的字段配置
 */
export function defaultFilterValue(field: TableFilterFieldResult): unknown {
  const value = field.defaultValue

  if ((field.valueKind !== FILTER_VALUE_KIND.DATE && field.valueKind !== FILTER_VALUE_KIND.DATETIME)
    || typeof value !== 'object'
    || value === null
    || Reflect.get(value, 'mode') !== FILTER_DEFAULT_VALUE_MODE.RELATIVE_DAYS) {
    return cloneFilterPayload(value)
  }

  const days = Number(Reflect.get(value, 'days'))

  if (!Number.isInteger(days) || days < 1 || days > FILTER_RELATIVE_DAYS_MAX) {
    return undefined
  }
  return createRecentLocalDateRange(field.valueKind, days)
}

/**
 * 从默认展示字段构造可直接执行的默认条件
 * 空值字段只显示在基础筛选栏，不进入表达式，也不自动查询
 * @param fields 可用于基础筛选的字段配置
 * @param t 生成校验文案的翻译函数
 */
export function createDefaultFilter(
  fields: TableFilterFieldResult[],
  t: I18nFn,
): FilterGroup | undefined {
  const executableRules = fields
    .filter(field => field.basicBarVisible)
    .map(field => createRule(field))
    .filter((rule) => {
      const candidate = createGroupDraft()

      candidate.children = [rule]
      return validateDraft(candidate, fields, t).length === 0
    })

  if (executableRules.length === 0) {
    return undefined
  }

  const appliedDraft = createGroupDraft()

  appliedDraft.children = executableRules.map(rule => cloneFilterPayload(rule))
  return serializeDraft(appliedDraft)
}

/**
 * 递归按对象键排序，避免属性插入顺序影响比较；数组顺序保留
 * @param value 需要按对象键排序的规则值
 */
function normalizeSignatureValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(normalizeSignatureValue)
  }
  if (typeof value !== 'object' || value === null) {
    return value
  }
  return Object.fromEntries(
    Object.entries(value)
      .toSorted(([left], [right]) => left.localeCompare(right))
      .map(([key, child]) => [
        key,
        normalizeSignatureValue(child),
      ]),
  )
}

/**
 * 仅按筛选协议字段递归构造规范节点，忽略响应对象的属性插入顺序和扩展字段
 * @param node 需要整理成协议格式的筛选节点
 */
function normalizeSignatureNode(node: FilterNode): FilterNode {
  if (node.nodeType === FILTER_EXPRESSION_NODE_TYPE.GROUP) {
    return {
      nodeType: FILTER_EXPRESSION_NODE_TYPE.GROUP,
      logic: node.logic,
      children: node.children.map(normalizeSignatureNode),
    }
  }

  const normalized: FilterRule = {
    nodeType: FILTER_EXPRESSION_NODE_TYPE.RULE,
    fieldKey: node.fieldKey,
    operator: node.operator,
  }

  if (node.value !== undefined) {
    normalized.value = normalizeSignatureValue(node.value)
  }
  return normalized
}

/**
 * 生成筛选和排序条件的比较文本，忽略附加字段与对象属性顺序
 * @param filter 当前筛选表达式
 * @param sorting 当前排序规则
 */
export function filterSignature(
  filter: FilterGroup | undefined,
  sorting: readonly TableSortRule[],
) {
  const normalizedFilter = normalizeSignatureNode(filter ?? createEmptyFilter())

  const normalizedSorting = sorting.map(rule => ({
    fieldKey: rule.fieldKey,
    direction: rule.direction,
  }))

  return JSON.stringify({ filter: normalizedFilter, sorting: normalizedSorting })
}
