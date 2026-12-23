import type { DataScopeType } from '../generated'
import { isEnumValue } from '@panova/utils/value'
import { DATA_SCOPE_TYPE } from '../generated'

/**
 * 识别后端返回的范围类型；对不上的值按无行可见处理
 *
 * @param value 接口返回值
 * @returns 已知的范围类型
 */
export function toDataScopeType(value: Nullish<string>): DataScopeType {
  return isEnumValue(DATA_SCOPE_TYPE, value)
    ? value
    : DATA_SCOPE_TYPE.NONE
}

/**
 * 指定组织、部门或用户时才需要勾 ID
 *
 * @param type 范围类型
 * @returns 需要 ID 列表时返回 true
 */
export function dataScopeRequiresIds(type: DataScopeType): boolean {
  return type === DATA_SCOPE_TYPE.CUSTOM_ORG
    || type === DATA_SCOPE_TYPE.CUSTOM_DEPT
    || type === DATA_SCOPE_TYPE.CUSTOM_USER
}

/** 可按组织、部门或本人语义解析的结构范围，可附加可选 filter */
const STRUCTURAL_DATA_SCOPE_TYPES: ReadonlySet<DataScopeType> = new Set([
  DATA_SCOPE_TYPE.ORG,
  DATA_SCOPE_TYPE.ORG_AND_CHILD,
  DATA_SCOPE_TYPE.CHILD_ORG,
  DATA_SCOPE_TYPE.DEPT,
  DATA_SCOPE_TYPE.DEPT_AND_CHILD,
  DATA_SCOPE_TYPE.MANAGED_DEPT_AND_CHILD,
  DATA_SCOPE_TYPE.SELF,
  DATA_SCOPE_TYPE.SELF_AND_CHILD_ORG,
])

/**
 * 类型是否允许携带 filter（结构可选附加，CUSTOM_FILTER 强制）
 *
 * @param type 范围类型
 * @returns 允许或强制 filter 时返回 true
 */
export function dataScopeAllowsFilter(type: DataScopeType): boolean {
  return type === DATA_SCOPE_TYPE.CUSTOM_FILTER || STRUCTURAL_DATA_SCOPE_TYPES.has(type)
}

/**
 * CUSTOM_FILTER 必须带表达式；不代表结构类型是否允许附加 filter
 *
 * @param type 范围类型
 * @returns 必须填写筛选时返回 true
 */
export function dataScopeRequiresFilter(type: DataScopeType): boolean {
  return type === DATA_SCOPE_TYPE.CUSTOM_FILTER
}
