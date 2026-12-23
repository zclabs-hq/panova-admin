import type { FilterGroup, FilterNode, TableFilterFieldResult } from '@panova/framework/service/api'
import { FILTER_EXPRESSION_NODE_TYPE, FILTER_SUBMIT_TARGET, FILTER_VALUE_KIND } from '@panova/framework/enums'
import { toInstantFilterValue } from '@panova/framework/lib/dayjs'
import { cloneFilterPayload } from './filter-payload'
import { operatorUsesRange } from './operators'
import { findRootFieldRule, normalizeFilter } from './tree'
import { readFilterRange } from './value-control'

/**
 * 判断字段是否作为分页请求体参数提交
 * @param field 待判断的字段配置
 */
export function isQuerySubmitField(field: TableFilterFieldResult) {
  return field.submitTarget === FILTER_SUBMIT_TARGET.QUERY
}

/**
 * 查询参数在请求体上的属性名
 * @param field 查询参数字段配置
 */
function queryPropertyOf(field: TableFilterFieldResult) {
  return field.queryProperty ?? field.fieldKey
}

/**
 * 从表达式中收集查询参数字段对应的请求体属性
 * @param filter 当前筛选表达式
 * @param fields 用于识别查询参数的字段配置
 */
export function collectQueryParams(
  filter: FilterGroup | undefined,
  fields: TableFilterFieldResult[],
): Record<string, unknown> {
  const params: Record<string, unknown> = {}

  for (const field of fields.filter(isQuerySubmitField)) {
    const rule = findRootFieldRule(filter, field.fieldKey)

    if (rule?.value !== undefined) {
      const range = operatorUsesRange(rule.operator)
        ? readFilterRange(rule.value)
        : undefined

      // 普通参数的区间按起止数组提交，表达式和个人视图仍保留 start/end 对象
      const value = range == null
        ? rule.value
        : [
            range.start,
            range.end,
          ]

      params[queryPropertyOf(field)] = field.valueKind === FILTER_VALUE_KIND.DATETIME
        ? toInstantFilterValue(value)
        : cloneFilterPayload(value)
    }
    else if (field.emptyQueryValue != null && field.emptyQueryValue.length > 0) {
      params[queryPropertyOf(field)] = field.emptyQueryValue
    }
  }
  return params
}

/**
 * 递归移除查询参数规则，并丢弃因此变空的子组
 * @param node 待递归清理的筛选分组
 * @param queryKeys 应从表达式移出的查询参数字段键
 */
function stripQueryNodes(node: FilterGroup, queryKeys: Set<string>): FilterGroup {
  const children: FilterNode[] = []

  for (const child of node.children) {
    if (child.nodeType === FILTER_EXPRESSION_NODE_TYPE.RULE) {
      if (!queryKeys.has(child.fieldKey)) {
        children.push(cloneFilterPayload(child))
      }
      continue
    }

    const next = stripQueryNodes(child, queryKeys)

    if (next.children.length > 0) {
      children.push(next)
    }
  }
  return {
    nodeType: FILTER_EXPRESSION_NODE_TYPE.GROUP,
    logic: node.logic,
    children,
  }
}

/**
 * 日期时间在请求边界转换为 UTC，编辑草稿和个人视图保留选择器格式
 * @param filter 待转换的筛选表达式
 * @param fields 用于识别日期时间字段的配置
 */
export function toRequestFilter(filter: FilterGroup, fields: TableFilterFieldResult[]): FilterGroup {
  const datetimeKeys = new Set(fields.filter(field => field.valueKind === FILTER_VALUE_KIND.DATETIME).map(field => field.fieldKey))

  /**
   * 仅在请求边界转换日期时间规则值
   * @param node 待转换的筛选节点
   */
  function convert(node: FilterNode): FilterNode {
    if (node.nodeType === FILTER_EXPRESSION_NODE_TYPE.GROUP) {
      return {
        ...node,
        children: node.children.map(convert),
      }
    }
    return datetimeKeys.has(node.fieldKey) && node.value !== undefined
      ? {
          ...node,
          value: toInstantFilterValue(node.value),
        }
      : cloneFilterPayload(node)
  }
  return {
    ...filter,
    children: filter.children.map(convert),
  }
}

/**
 * 从表达式中剔除查询参数规则，剩余部分才提交为 filter
 * @param filter 当前筛选表达式
 * @param fields 用于识别查询参数的字段配置
 */
export function stripQueryFields(
  filter: FilterGroup | undefined,
  fields: TableFilterFieldResult[],
): FilterGroup | undefined {
  if (filter == null) {
    return undefined
  }

  const queryKeys = new Set(fields.filter(isQuerySubmitField).map(field => field.fieldKey))

  if (queryKeys.size === 0) {
    return toRequestFilter(filter, fields)
  }
  return normalizeFilter(toRequestFilter(stripQueryNodes(filter, queryKeys), fields))
}
