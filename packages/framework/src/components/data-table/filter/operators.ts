import type { FilterOperator } from '@panova/framework/service/api'
import { FILTER_OPERATOR } from '@panova/framework/enums'
import { joinDisplayParts } from '@panova/utils/display'

/** 空值类操作符：规则本身就是条件，控件不收集筛选值 */
const NO_VALUE_OPERATORS = new Set<FilterOperator>([
  FILTER_OPERATOR.IS_EMPTY,
  FILTER_OPERATOR.IS_NOT_EMPTY,
  FILTER_OPERATOR.IS_NULL,
  FILTER_OPERATOR.IS_NOT_NULL,
])

/** 多选操作符：值必须是数组，空数组视为未填写 */
const MULTI_VALUE_OPERATORS = new Set<FilterOperator>([FILTER_OPERATOR.IN, FILTER_OPERATOR.NOT_IN])

/** 区间操作符：值是 { start, end }，缺一端不能提交 */
const RANGE_OPERATORS = new Set<FilterOperator>([FILTER_OPERATOR.BETWEEN, FILTER_OPERATOR.NOT_BETWEEN])

/**
 * 判断字符串是否为协议内操作符
 * @param value 待判断的操作符协议值
 */
export function isFilterOperator(value: string): value is FilterOperator {
  return Object.hasOwn(FILTER_OPERATOR, value)
}

/**
 * 返回本地化名称和协议值，仅用于管理员配置
 * @param operatorLabel 取操作符名称的函数，传 `useDict(DICT_TYPE.FILTER_OPERATOR).label`
 * @param operator 操作符协议值
 */
export function getFilterOperatorOptionLabel(operatorLabel: (operator: FilterOperator) => string, operator: FilterOperator) {
  return joinDisplayParts([
    operatorLabel(operator),
    operator,
  ])
}

/**
 * 判断操作符是否需要筛选值
 * @param operator 待判断的操作符
 */
export function operatorNeedsValue(operator: FilterOperator) {
  return !NO_VALUE_OPERATORS.has(operator)
}

/**
 * 判断操作符是否接收多个值
 * @param operator 待判断的操作符
 */
export function operatorUsesMultipleValues(operator: FilterOperator) {
  return MULTI_VALUE_OPERATORS.has(operator)
}

/**
 * 判断操作符是否接收起止范围
 * @param operator 待判断的操作符
 */
export function operatorUsesRange(operator: FilterOperator) {
  return RANGE_OPERATORS.has(operator)
}

/**
 * 判断操作符的值结构，切换操作符时据此决定能否保留已填的值
 * @param operator 要判断的操作符
 */
function getOperatorValueShape(operator: FilterOperator) {
  if (!operatorNeedsValue(operator)) {
    return 'NONE'
  }
  if (operatorUsesRange(operator)) {
    return 'RANGE'
  }
  if (operatorUsesMultipleValues(operator)) {
    return 'MULTIPLE'
  }
  return 'SCALAR'
}

/**
 * 判断切换操作符后能否保留已填的值，两个操作符的值结构相同才保留
 * @param previous 切换前的操作符
 * @param next 准备切换到的操作符
 */
export function canPreserveOperatorValue(previous: FilterOperator, next: FilterOperator) {
  // 不需要填值的操作符没有可保留的内容
  const previousShape = getOperatorValueShape(previous)

  return previousShape !== 'NONE' && previousShape === getOperatorValueShape(next)
}
