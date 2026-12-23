import type { RowData } from '@tanstack/vue-table'
import type { DataTableColumn } from '../types'
import { isSystemColumnDefinition } from './column'

/**
 * 服务端列筛选会关闭 TanStack 的本地过滤；全局搜索仍在当前页独立匹配带访问器的业务列
 * @param column 待判断的业务列定义
 */
function canSearchColumnByGlobalFilter<TRow extends RowData>(column: DataTableColumn<TRow>) {
  if (column.enableGlobalFilter === false) {
    return false
  }
  if (isSystemColumnDefinition(column)) {
    return false
  }
  return 'accessorKey' in column || 'accessorFn' in column
}

/**
 * 按列访问器读取用于全局搜索的原始值
 * @param row 当前页的原始行
 * @param rowIndex 当前行在结果中的位置
 * @param column 要读取搜索值的列定义
 */
function readColumnSearchValue<TRow extends RowData>(
  row: TRow,
  rowIndex: number,
  column: DataTableColumn<TRow>,
): unknown {
  if ('accessorFn' in column && typeof column.accessorFn === 'function') {
    return column.accessorFn(row, rowIndex)
  }
  if ('accessorKey' in column && column.accessorKey != null) {
    return Reflect.get(row, column.accessorKey)
  }
  return undefined
}

/**
 * 与 TanStack 默认 `includesString` 一致：大小写不敏感的包含匹配
 * @param value 列访问器返回的原始值
 * @param keyword 已归一化的搜索词
 */
function matchesGlobalKeyword(value: unknown, keyword: string) {
  if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') {
    return false
  }
  return String(value).toLowerCase().includes(keyword)
}

/**
 * 在当前页数据上应用全局搜索，任意一列命中即保留该行
 *
 * @param rows 当前页原始行
 * @param columns 已规范化的列定义
 * @param keyword 用户输入的关键字
 */
export function applyClientGlobalFilter<TRow extends RowData>(
  rows: TRow[],
  columns: DataTableColumn<TRow>[],
  keyword: string,
): TRow[] {
  const normalizedKeyword = keyword.trim().toLowerCase()

  if (normalizedKeyword.length === 0) {
    return rows
  }

  const searchableColumns = columns.filter(column => canSearchColumnByGlobalFilter(column))

  if (searchableColumns.length === 0) {
    return rows
  }

  return rows.filter((row, rowIndex) =>
    searchableColumns.some(column =>
      matchesGlobalKeyword(readColumnSearchValue(row, rowIndex, column), normalizedKeyword),
    ),
  )
}
