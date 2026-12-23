import type { I18nFn } from '@panova/framework/locales'
import type { FilterGroup, FilterNode, FilterRule, TableFilterFieldResult } from '@panova/framework/service/api'
import type { FilterDraftIssue, FilterGroupDraft, FilterNodeDraft, FilterRuleDraft } from './types'
import { FILTER_EXPRESSION_LOGIC, FILTER_EXPRESSION_NODE_TYPE, FILTER_VALUE_KIND } from '@panova/framework/enums'
import { FILTER_GROUP_MAX_DEPTH, FILTER_MULTI_VALUE_MAX, FILTER_RULE_MAX, FILTER_TEXT_MAX_LENGTH } from './constants'
import { operatorNeedsValue, operatorUsesMultipleValues, operatorUsesRange } from './operators'
import { isQuerySubmitField } from './query-params'
import { readFilterRange } from './value-control'

/**
 * 规则与当前字段配置对不上的原因
 * fieldMissing 字段已停用或移除，operatorRemoved 字段不再支持该操作符，
 * queryFieldLocation 查询参数字段不在根 AND 分组，queryFieldDuplicate 查询参数字段重复；
 * 后三项与 advancedFilter.validation 下的文案键同名
 */
type RuleFieldProblem = 'fieldMissing' | 'operatorRemoved' | 'queryFieldLocation' | 'queryFieldDuplicate'

/**
 * 检查规则引用的字段、操作符和查询参数位置，已保存视图的兼容检查和草稿校验共用
 * 查询参数条件会从 filter 中移出，再写进分页请求体；它只能是根 AND 的直接规则，否则移出后会改变原来的 OR 或嵌套语义
 * @param rule 待检查的规则
 * @param field 规则引用的当前字段配置，找不到时为 undefined
 * @param queryFieldAllowed 当前层级是否允许查询参数字段
 * @param usedQueryFields 已出现的查询参数字段键，检查通过时登记当前字段
 */
function checkRuleField(
  rule: FilterRule,
  field: TableFilterFieldResult | undefined,
  queryFieldAllowed: boolean,
  usedQueryFields: Set<string>,
): RuleFieldProblem | undefined {
  if (field == null) {
    return 'fieldMissing'
  }
  if (!field.allowedOperators.includes(rule.operator)) {
    return 'operatorRemoved'
  }
  if (!isQuerySubmitField(field)) {
    return undefined
  }
  if (!queryFieldAllowed) {
    return 'queryFieldLocation'
  }
  if (usedQueryFields.has(field.fieldKey)) {
    return 'queryFieldDuplicate'
  }

  usedQueryFields.add(field.fieldKey)
  return undefined
}

/**
 * 判断值是否为有效有限数字；空字符串不是 0，必须按未填写处理
 * @param value 待判断的原始输入值
 */
function isFiniteNumberValue(value: unknown) {
  if (value == null || (typeof value === 'string' && value.trim().length === 0)) {
    return false
  }
  return Number.isFinite(Number(value))
}

/**
 * 检查已保存表达式用到的字段或操作符，是否还对得上当前配置
 * @param filter 已保存的筛选表达式
 * @param fields 当前可用字段配置
 * @param t 生成不兼容原因的翻译函数
 */
export function invalidFilterReason(
  filter: FilterGroup,
  fields: TableFilterFieldResult[],
  t: I18nFn,
): string | undefined {
  const fieldMap = new Map(fields.map(field => [field.fieldKey, field]))

  const usedQueryFields = new Set<string>()

  let reason: string | undefined

  /**
   * 找到第一处不兼容即可停止，视图菜单只需要给出一个明确原因
   * @param node 当前检查的筛选节点
   * @param queryFieldAllowed 当前层级是否允许查询参数字段
   */
  function visit(node: FilterNode, queryFieldAllowed: boolean) {
    if (reason != null) {
      return
    }
    if (node.nodeType === FILTER_EXPRESSION_NODE_TYPE.GROUP) {
      const childAllowsQueryField = node === filter && node.logic === FILTER_EXPRESSION_LOGIC.AND

      node.children.forEach(child => visit(child, childAllowsQueryField))
      return
    }

    const field = fieldMap.get(node.fieldKey)

    const problem = checkRuleField(node, field, queryFieldAllowed, usedQueryFields)

    if (problem == null) {
      return
    }
    reason = problem === 'fieldMissing' || field == null
      ? t('advancedFilter.validation.fieldRemoved')
      : t(`advancedFilter.validation.${problem}`, { label: field.label })
  }

  visit(filter, false)
  return reason
}

/**
 * 在提交前检查草稿是否填写完整
 * @param root 待提交的草稿根节点
 * @param fields 当前可用字段配置
 * @param t 生成校验文案的翻译函数
 */
export function validateDraft(
  root: FilterNodeDraft,
  fields: TableFilterFieldResult[],
  t: I18nFn,
): FilterDraftIssue[] {
  const fieldMap = new Map(fields.map(field => [field.fieldKey, field]))

  const usedQueryFields = new Set<string>()

  let ruleCount = 0

  const issues: FilterDraftIssue[] = []

  /**
   * 错误同时保留前端键和后端路径，页面聚焦与接口报错都靠这两个坐标
   * @param node 产生错误的草稿节点
   * @param path 对应后端错误的节点路径
   * @param message 显示给用户的错误文案
   * @param code 未填值时为 enterValue，其他错误不传
   */
  function report(node: FilterNodeDraft, path: string, message: string, code?: FilterDraftIssue['code']) {
    issues.push({ key: node.key, path, message, code })
  }

  /**
   * 校验多值规则的数量、文本内容及数字格式
   * @param node 待检查的多值规则
   * @param field 该规则对应的字段配置
   * @param path 规则在筛选树中的路径
   */
  function validateMultipleValue(
    node: FilterRuleDraft,
    field: TableFilterFieldResult,
    path: string,
  ) {
    const values = node.value

    if (!Array.isArray(values) || values.length === 0) {
      report(node, path, t('advancedFilter.validation.selectValue', { label: field.label }))
      return
    }
    if (values.length > FILTER_MULTI_VALUE_MAX) {
      report(node, path, t('advancedFilter.validation.maxValues', { label: field.label, max: FILTER_MULTI_VALUE_MAX }))
      return
    }

    if (field.valueKind === FILTER_VALUE_KIND.TEXT && values.some(value => String(value).trim().length === 0)) {
      report(node, path, t('advancedFilter.validation.emptyTextValue', { label: field.label }))
      return
    }
    if (field.valueKind === FILTER_VALUE_KIND.TEXT && values.some(value => String(value).length > FILTER_TEXT_MAX_LENGTH)) {
      report(node, path, t('advancedFilter.validation.maxListTextLength', { label: field.label, max: FILTER_TEXT_MAX_LENGTH }))
      return
    }
    if (field.valueKind === FILTER_VALUE_KIND.NUMBER && values.some(value => !isFiniteNumberValue(value))) {
      report(node, path, t('advancedFilter.validation.validNumber', { label: field.label }))
    }
  }

  /**
   * 校验区间两端均已填写且起点不大于终点
   * @param node 待检查的区间规则
   * @param field 该规则对应的字段配置
   * @param path 规则在筛选树中的路径
   */
  function validateRangeValue(
    node: FilterRuleDraft,
    field: TableFilterFieldResult,
    path: string,
  ) {
    const range = readFilterRange(node.value)

    if (range == null || range.start === '' || range.start == null || range.end === '' || range.end == null) {
      report(node, path, t('advancedFilter.validation.completeRange', { label: field.label }))
      return
    }
    if (field.valueKind === FILTER_VALUE_KIND.NUMBER && (!isFiniteNumberValue(range.start) || !isFiniteNumberValue(range.end))) {
      report(node, path, t('advancedFilter.validation.validNumberRange', { label: field.label }))
      return
    }

    const reversed = field.valueKind === FILTER_VALUE_KIND.NUMBER
      ? Number(range.start) > Number(range.end)
      : String(range.start) > String(range.end)

    if (reversed) {
      report(node, path, t('advancedFilter.validation.rangeOrder', { label: field.label }))
    }
  }

  /**
   * 按字段类型校验单值规则的内容
   * @param node 待检查的单值规则
   * @param field 该规则对应的字段配置
   * @param path 规则在筛选树中的路径
   */
  function validateSingleValue(
    node: FilterRuleDraft,
    field: TableFilterFieldResult,
    path: string,
  ) {
    if (field.valueKind === FILTER_VALUE_KIND.TEXT) {
      if (typeof node.value !== 'string' || node.value.trim().length === 0) {
        report(node, path, t('advancedFilter.validation.enterValue', { label: field.label }), 'enterValue')
        return
      }
      if (node.value.length > FILTER_TEXT_MAX_LENGTH) {
        report(node, path, t('advancedFilter.validation.maxTextLength', { label: field.label, max: FILTER_TEXT_MAX_LENGTH }))
      }
      return
    }

    if (field.valueKind === FILTER_VALUE_KIND.NUMBER && !isFiniteNumberValue(node.value)) {
      report(node, path, t('advancedFilter.validation.validNumber', { label: field.label }))
      return
    }

    if (field.valueKind === FILTER_VALUE_KIND.BOOLEAN && typeof node.value !== 'boolean') {
      report(node, path, t('advancedFilter.validation.selectBoolean', { label: field.label }))
      return
    }

    if (node.value === '' || node.value == null) {
      report(node, path, t('advancedFilter.validation.enterValue', { label: field.label }), 'enterValue')
    }
  }

  /**
   * 校验字段、操作符和值，并限制查询参数所在层级
   * @param node 待检查的规则草稿
   * @param path 规则在筛选树中的路径
   * @param queryFieldAllowed 当前层级是否允许查询参数字段
   */
  function validateRule(node: FilterRuleDraft, path: string, queryFieldAllowed: boolean) {
    // 1. 限制规则总数，再确认字段、操作符和查询参数位置仍对得上当前配置
    ruleCount += 1
    if (ruleCount > FILTER_RULE_MAX) {
      report(node, path, t('advancedFilter.validation.maxRules'))
      return
    }
    if (node.fieldKey.length === 0) {
      report(node, path, t('advancedFilter.selectField'))
      return
    }

    const field = fieldMap.get(node.fieldKey)

    const problem = checkRuleField(node, field, queryFieldAllowed, usedQueryFields)

    if (problem === 'fieldMissing' || problem === 'operatorRemoved' || field == null) {
      report(node, path, t('advancedFilter.validation.fieldOrOperatorInvalid'))
      return
    }
    if (problem != null) {
      report(node, path, t(`advancedFilter.validation.${problem}`, { label: field.label }))
      return
    }

    // 2. 无值操作符无需检查内容，其余分别校验多值、区间或单值
    if (!operatorNeedsValue(node.operator)) {
      return
    }
    if (operatorUsesMultipleValues(node.operator)) {
      validateMultipleValue(node, field, path)
      return
    }
    if (operatorUsesRange(node.operator)) {
      validateRangeValue(node, field, path)
      return
    }
    validateSingleValue(node, field, path)
  }

  /**
   * 拒绝空分组和过深层级，再递归检查子节点
   * @param node 待检查的分组草稿
   * @param depth 当前分组深度
   * @param path 分组在筛选树中的路径
   */
  function validateGroup(node: FilterGroupDraft, depth: number, path: string) {
    if (node.children.length === 0) {
      report(node, path, t('advancedFilter.validation.emptyGroup'))
      return
    }
    if (depth > FILTER_GROUP_MAX_DEPTH) {
      report(node, path, t('advancedFilter.validation.maxDepth'))
      return
    }

    const childAllowsQueryField = depth === 1 && node.logic === FILTER_EXPRESSION_LOGIC.AND

    node.children.forEach((child, index) => {
      visit(child, depth + 1, `${path}.children[${index}]`, childAllowsQueryField)
    })
  }

  /**
   * 递归只负责分派节点类型，具体规则交给各自的检查函数
   * @param node 当前递归节点
   * @param depth 当前节点深度
   * @param path 节点在筛选树中的路径
   * @param queryFieldAllowed 当前层级是否允许查询参数字段
   */
  function visit(node: FilterNodeDraft, depth: number, path: string, queryFieldAllowed: boolean) {
    if (node.nodeType === FILTER_EXPRESSION_NODE_TYPE.GROUP) {
      validateGroup(node, depth, path)
      return
    }
    validateRule(node, path, queryFieldAllowed)
  }

  visit(root, 1, '$', false)
  return issues
}
