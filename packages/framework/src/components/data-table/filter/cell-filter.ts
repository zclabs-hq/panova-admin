import type { LocalDateRange } from '@panova/framework/lib/dayjs'
import type { FilterOperator, TableFilterFieldResult } from '@panova/framework/service/api'
import type { Dayjs } from 'dayjs'
import { FILTER_OPERATOR, FILTER_VALUE_KIND } from '@panova/framework/enums'
import { DATETIME_PICKER_FORMAT, DEFAULT_DATE_FORMAT, parseBusinessInstant } from '@panova/framework/lib/dayjs'
import { toOptionalText } from '@panova/utils/value'
import { operatorNeedsValue, operatorUsesMultipleValues, operatorUsesRange } from './operators'

/**
 * 单元格原始值能否写入筛选：空值、对象和数组都不收
 * @param raw 单元格的原始值
 */
function isFillableScalar(raw: unknown): raw is string | number | boolean {
  if (typeof raw === 'string') {
    return raw !== ''
  }
  return typeof raw === 'number' || typeof raw === 'boolean'
}

/**
 * 布尔筛选只认 true/false 及其常见文本和数字写法
 * @param raw 单元格的原始标量
 */
function toBooleanCellValue(raw: string | number | boolean): boolean | undefined {
  if (raw === true || raw === 'true' || raw === 1 || raw === '1') {
    return true
  }
  if (raw === false || raw === 'false' || raw === 0 || raw === '0') {
    return false
  }
  return undefined
}

/**
 * 日期区间：DATE 起止都是当天，DATETIME 覆盖当天的 00:00 到 23:59
 * @param kind 日期或日期时间字段类型
 * @param parsed 已解析的业务时间
 */
function toDateRange(kind: `${FILTER_VALUE_KIND.DATE}` | `${FILTER_VALUE_KIND.DATETIME}`, parsed: Dayjs): LocalDateRange {
  if (kind === FILTER_VALUE_KIND.DATE) {
    const day = parsed.format(DEFAULT_DATE_FORMAT)

    return { start: day, end: day }
  }
  return {
    start: parsed.startOf('day').format(DATETIME_PICKER_FORMAT),
    end: parsed.endOf('day').format(DATETIME_PICKER_FORMAT),
  }
}

/**
 * 按日期字段的默认操作符转换；对不上的操作符不填
 * @param field 日期字段的配置
 * @param raw 单元格的原始标量
 * @param operator 当前筛选操作符
 */
function toDateCellValue(field: TableFilterFieldResult, raw: string | number | boolean, operator: FilterOperator): string | LocalDateRange | undefined {
  if (field.valueKind !== FILTER_VALUE_KIND.DATE && field.valueKind !== FILTER_VALUE_KIND.DATETIME) {
    return undefined
  }
  if (typeof raw === 'boolean') {
    return undefined
  }
  if (field.valueKind === FILTER_VALUE_KIND.DATE && typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return operatorUsesRange(operator)
      ? { start: raw, end: raw }
      : raw
  }

  const parsed = parseBusinessInstant(raw)

  if (!parsed.isValid()) {
    return undefined
  }
  if (operatorUsesRange(operator)) {
    return toDateRange(field.valueKind, parsed)
  }
  if ((operator === FILTER_OPERATOR.EQ || operator === FILTER_OPERATOR.NE) && field.valueKind === FILTER_VALUE_KIND.DATE) {
    return parsed.format(DEFAULT_DATE_FORMAT)
  }
  return undefined
}

/**
 * 按字段值类型把标量转成基础筛选草稿值
 * @param field 目标筛选字段配置
 * @param raw 单元格的原始标量
 * @param operator 当前筛选操作符
 */
function toScalarCellValue(field: TableFilterFieldResult, raw: string | number | boolean, operator: FilterOperator): unknown | undefined {
  if (field.valueKind === FILTER_VALUE_KIND.DATE || field.valueKind === FILTER_VALUE_KIND.DATETIME) {
    return toDateCellValue(field, raw, operator)
  }
  if (field.valueKind === FILTER_VALUE_KIND.NUMBER) {
    const next = Number(raw)

    return Number.isNaN(next)
      ? undefined
      : operatorUsesRange(operator)
        ? { start: next, end: next }
        : next
  }
  if (field.valueKind === FILTER_VALUE_KIND.BOOLEAN) {
    return toBooleanCellValue(raw)
  }
  return String(raw)
}

/**
 * 把单元格原始值转成基础筛选草稿值
 * 无值操作符、空值、对象、数组、无法解析或操作符不接收该值时返回 undefined
 *
 * @param field 列 id 对应的筛选字段，转换使用它的值类型
 * @param raw 单元格原始值
 * @param operator 当前条件的操作符；缺省使用字段默认操作符
 */
export function toBasicCellValue(field: TableFilterFieldResult, raw: unknown, operator: FilterOperator = field.defaultOperator): unknown | undefined {
  if (!operatorNeedsValue(operator) || !isFillableScalar(raw)) {
    return undefined
  }

  const converted = toScalarCellValue(field, raw, operator)

  if (converted === undefined) {
    return undefined
  }
  return operatorUsesMultipleValues(operator)
    ? [converted]
    : converted
}

/**
 * 按手写搜索条件里该键的当前类型转换单元格原始值
 * 只支持字符串和数字；空值、对象、数组以及其他当前类型返回 undefined
 *
 * @param current 搜索草稿里该键的当前值，用来决定目标类型
 * @param raw 单元格原始值
 */
export function toSearchParamValue(current: unknown, raw: unknown): string | number | undefined {
  if (!isFillableScalar(raw)) {
    return undefined
  }
  if (typeof current === 'string') {
    // 字符串搜索条件原样保留单元格文本，不去首尾空白
    return toOptionalText(raw, { trim: false })
  }
  if (typeof current === 'number') {
    const next = Number(raw)

    return Number.isNaN(next)
      ? undefined
      : next
  }
  return undefined
}
