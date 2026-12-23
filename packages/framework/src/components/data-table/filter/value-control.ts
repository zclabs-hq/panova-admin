import type { FilterOperator, TableFilterFieldResult } from '@panova/framework/service/api'
import { FILTER_OPTION_TYPE, FILTER_VALUE_KIND } from '@panova/framework/enums'
import { operatorNeedsValue, operatorUsesMultipleValues, operatorUsesRange } from './operators'

/**
 * 规则值使用的编辑控件
 * none 不收集值，dateRange 和 numberRange 编辑起止区间，boolean 和 options 是下拉选择，
 * textList 是逗号分隔的多值输入，datetime 和 date 是单值日期，input 是文本或数字输入框
 */
export type FilterValueControl
  = | 'none'
    | 'dateRange'
    | 'numberRange'
    | 'boolean'
    | 'options'
    | 'textList'
    | 'datetime'
    | 'date'
    | 'input'

/**
 * 按字段类型、选项来源和操作符决定值控件，基础栏和高级筛选共用同一套判定
 * 操作符决定单值、多值或区间，字段类型和选项来源决定具体控件
 * @param field 规则引用的字段配置
 * @param operator 规则当前的操作符
 */
export function getFilterValueControl(field: TableFilterFieldResult, operator: FilterOperator): FilterValueControl {
  if (!operatorNeedsValue(operator)) {
    return 'none'
  }
  if (operatorUsesRange(operator)) {
    return field.valueKind === FILTER_VALUE_KIND.DATE || field.valueKind === FILTER_VALUE_KIND.DATETIME
      ? 'dateRange'
      : 'numberRange'
  }
  if (field.valueKind === FILTER_VALUE_KIND.BOOLEAN) {
    return 'boolean'
  }
  if (field.valueSource !== FILTER_OPTION_TYPE.NONE) {
    return 'options'
  }
  if (operatorUsesMultipleValues(operator)) {
    return 'textList'
  }
  if (field.valueKind === FILTER_VALUE_KIND.DATETIME) {
    return 'datetime'
  }
  return field.valueKind === FILTER_VALUE_KIND.DATE
    ? 'date'
    : 'input'
}

/**
 * 读取区间筛选值的起止端点，端点保留原始值，由调用方按字段类型解读
 * 不是 { start, end } 对象时返回 undefined
 * @param value 规则或查询条件里的区间值
 */
export function readFilterRange(value: unknown): { start: unknown, end: unknown } | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return undefined
  }
  return {
    start: Reflect.get(value, 'start'),
    end: Reflect.get(value, 'end'),
  }
}
