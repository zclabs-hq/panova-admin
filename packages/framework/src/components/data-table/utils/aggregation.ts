import type { RowData } from '@tanstack/vue-table'
import type { DataTableAggregationFn, DataTableRowInstance } from '../types'
import { isPresent, toFiniteNumber } from '@panova/utils/value'
import { uniq } from 'es-toolkit'
import { mean, median, sum } from 'es-toolkit/math'

/** 聚合结果使用当前语言的数字格式 */
const numberFormatter = new Intl.NumberFormat()

/**
 * 有限数值最多保留两位小数，并按当前语言分组显示
 * @param value 待格式化的聚合数值
 */
function formatNumber(value: number): string {
  if (!Number.isFinite(value))
    return ''
  return numberFormatter.format(Number.isInteger(value)
    ? value
    : Number(value.toFixed(2)))
}

/** 数字列聚合函数名 */
type NumberAggregationFn = Exclude<DataTableAggregationFn, 'count' | 'unique' | 'uniqueCount'>

/** 数字聚合直接返回格式化后的展示文本 */
const numberAggregators: Record<NumberAggregationFn, (values: number[]) => string> = {
  sum: values => formatNumber(sum(values)),
  mean: values => formatNumber(mean(values)),
  median: values => formatNumber(median(values)),
  min: values => formatNumber(Math.min(...values)),
  max: values => formatNumber(Math.max(...values)),
}

/**
 * 聚合当前可见行的指定列并返回展示文本
 *
 * count 和 unique 不要求数值
 * 数字类聚合会先过滤非数字值，没有有效数字时返回空串
 *
 * @param rows 参与聚合的行，通常是当前页可见行
 * @param columnId 聚合列 id
 * @param fn 聚合函数名
 * @returns 格式化后的聚合展示文本
 */
export function aggregateRows<TRow extends RowData>(
  rows: DataTableRowInstance<TRow>[],
  columnId: string,
  fn: DataTableAggregationFn,
) {
  const values = rows.map(row => row.getValue(columnId)).filter(isPresent)

  if (fn === 'count') {
    return formatNumber(values.length)
  }

  if (fn === 'unique' || fn === 'uniqueCount') {
    const uniqueValues = uniq(values)

    return fn === 'uniqueCount'
      ? formatNumber(uniqueValues.length)
      : uniqueValues.join(' | ')
  }

  const numbers = values.map(toFiniteNumber).filter((value): value is number => value !== null)

  if (!numbers.length) {
    return ''
  }

  return numberAggregators[fn](numbers)
}

/**
 * 未指定聚合方式时，为纯数字列推断默认求和
 *
 * @param rows 用于取样判断的行
 * @param columnId 待推断的列 id
 * @returns 列值全部是数字时返回 'sum'，否则返回 null 表示不做默认聚合
 */
export function inferAggregationFn<TRow extends RowData>(
  rows: DataTableRowInstance<TRow>[],
  columnId: string,
): Nullable<DataTableAggregationFn> {
  const values = rows.map(row => row.getValue(columnId)).filter(isPresent)

  if (!values.length) {
    return null
  }

  return values.every(value => toFiniteNumber(value) !== null)
    ? 'sum'
    : null
}
