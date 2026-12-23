import type { DataResourceResult, FilterGroup, FilterNode, RoleDataRuleItemParams, RoleDataRuleResult } from '@panova/framework/service/api'
import type { DataScopeDraft } from './data-scope-draft'
import { isFilterOperator } from '@panova/framework/components/data-table'
import { DATA_SCOPE_ACTION, DATA_SCOPE_TYPE, FILTER_EXPRESSION_LOGIC, FILTER_EXPRESSION_NODE_TYPE, toDataScopeType } from '@panova/framework/enums'
import { isObject } from '@panova/utils/object'
import { isEnumValue } from '@panova/utils/value'
import { klona } from 'klona/json'
import { findDataScopeValidationIssue } from './data-scope-draft'

/** 单个资源的读写草稿及配置状态 */
export interface RoleDataResourceRow extends DataResourceResult {
  read: DataScopeDraft
  write: DataScopeDraft
  persisted: boolean
}

/** 为未配置的动作建立独立草稿 */
function emptyScope(): DataScopeDraft {
  return { dataScopeType: DATA_SCOPE_TYPE.NONE, dataScopeIds: [], dataScopeFilter: null }
}

/**
 * 解析接口中的 JSON 字符串，空值或无效 JSON 沿用未配置的回退值
 * @param raw 数据规则中的 JSON 字符串
 */
function parseRuleJson(raw: string | undefined): unknown {
  try {
    return raw
      ? JSON.parse(raw)
      : null
  }
  catch {
    return null
  }
}

/**
 * 判断解析出的值是不是完整的筛选节点：规则需有字段和协议内操作符，分组需逐层符合结构
 * @param value 筛选条件 JSON 中的一个节点
 */
function isFilterNode(value: unknown): value is FilterNode {
  if (isObject(value) && value.nodeType === FILTER_EXPRESSION_NODE_TYPE.RULE) {
    return typeof value.fieldKey === 'string'
      && typeof value.operator === 'string'
      && isFilterOperator(value.operator)
  }
  return isFilterGroup(value)
}

/**
 * 判断解析出的值是不是筛选分组，授权筛选的根节点只接受分组
 * @param value 筛选条件 JSON 解析结果
 */
function isFilterGroup(value: unknown): value is FilterGroup {
  return isObject(value)
    && value.nodeType === FILTER_EXPRESSION_NODE_TYPE.GROUP
    && isEnumValue(FILTER_EXPRESSION_LOGIC, value.logic)
    && Array.isArray(value.children)
    && value.children.every(isFilterNode)
}

/**
 * 合并资源目录与角色规则，保留后端返回的资源顺序
 * @param resources 当前工作区的资源目录
 * @param rules 角色已有的读写规则
 */
export function buildRoleDataRuleRows(resources: readonly DataResourceResult[], rules: readonly RoleDataRuleResult[]): RoleDataResourceRow[] {
  // 未配置的资源也展示为 NONE，保存其他行时不自动生成授权
  const byCode = new Map(resources.map((resource) => {
    const row: RoleDataResourceRow = {
      ...resource,
      read: emptyScope(),
      write: emptyScope(),
      persisted: false,
    }

    return [resource.code, row]
  }))

  for (const rule of rules) {
    const row = byCode.get(rule.resourceCode)

    if (!row)
      continue

    const ids = parseRuleJson(rule.scopeIds)

    const filter = parseRuleJson(rule.scopeFilter)

    row[rule.action === DATA_SCOPE_ACTION.WRITE
      ? 'write'
      : 'read'] = {
      dataScopeType: toDataScopeType(rule.scopeType),
      dataScopeIds: Array.isArray(ids)
        ? ids.map(String)
        : [],
      dataScopeFilter: isFilterGroup(filter)
        ? filter
        : null,
    }
    row.persisted = true
  }
  return [
    ...byCode.values(),
  ]
}

/**
 * 保存独立的读写快照，后续编辑不能修改已加载或已提交的基线
 * @param rows 完整资源草稿
 */
export function captureRoleDataScopes(rows: readonly RoleDataResourceRow[]) {
  return new Map(rows.map(row => [
    row.code,
    {
      read: klona(row.read),
      write: klona(row.write),
    },
  ]))
}

/**
 * 校验并构建全量提交，未配置且未编辑的 NONE 行不新增规则
 * @param rows 完整资源草稿，不受搜索和分页影响
 */
export function buildRoleDataRuleSubmission(rows: readonly RoleDataResourceRow[]) {
  // 读写分别提交，避免保存时丢失另一动作的授权
  const rules: RoleDataRuleItemParams[] = []

  for (const row of rows) {
    if (!row.persisted && row.read.dataScopeType === DATA_SCOPE_TYPE.NONE && row.write.dataScopeType === DATA_SCOPE_TYPE.NONE)
      continue

    for (const action of [DATA_SCOPE_ACTION.READ, DATA_SCOPE_ACTION.WRITE]) {
      const scope = action === DATA_SCOPE_ACTION.READ
        ? row.read
        : row.write

      const issue = findDataScopeValidationIssue(scope)

      if (issue)
        return { rules, issue }

      rules.push({
        resourceCode: row.code,
        action,
        scopeType: scope.dataScopeType,
        scopeIds: [...scope.dataScopeIds],
        scopeFilter: klona(scope.dataScopeFilter ?? null),
      })
    }
  }
  return { rules, issue: null }
}
