import type { TableFilterFieldResult, TableSortRule } from '@panova/framework/service/api'
import type { RowData, SortingState } from '@tanstack/vue-table'
import type { DataTableColumn } from '../types'
import { TABLE_SORT_DIRECTION } from '@panova/framework/enums'

// TanStack SortingState 与服务端排序协议的唯一双向适配器：
// DataTable 内部继续使用 { id, desc }，出入网络请求和保存视图时统一转换

/**
 * 把 TanStack 排序状态转换为服务端排序协议
 * @param sorting TanStack Table 当前排序状态
 */
export function toTableSortRules(sorting: SortingState): TableSortRule[] {
  return sorting.map(item => ({
    fieldKey: item.id,
    direction: item.desc ? TABLE_SORT_DIRECTION.DESC : TABLE_SORT_DIRECTION.ASC,
  }))
}

/**
 * 把服务端排序协议还原为 TanStack 排序状态
 * @param rules 服务端返回的排序规则
 */
export function toSortingState(rules: TableSortRule[]): SortingState {
  return rules.map(rule => ({
    id: rule.fieldKey,
    desc: rule.direction === TABLE_SORT_DIRECTION.DESC,
  }))
}

/**
 * 从后端运行时开放清单中提取允许排序的字段标识
 * @param fields 后端运行时字段能力
 */
export function createSortableFieldKeys(fields: readonly TableFilterFieldResult[]) {
  return new Set(fields.filter(field => field.sortable).map(field => field.fieldKey))
}

/**
 * 只保留当前运行时仍允许的服务端排序，并在无需修改时保留原数组引用
 * @param sorting 当前表格排序状态
 * @param sortableFieldKeys 后端当前允许排序的字段键
 */
export function retainRuntimeSorting(
  sorting: SortingState,
  sortableFieldKeys: ReadonlySet<string>,
): SortingState {
  const retained = sorting.filter(item => sortableFieldKeys.has(item.id))

  return retained.length === sorting.length
    ? sorting
    : retained
}

/**
 * 解析列对应的服务端字段标识；访问函数列必须显式声明与 fieldKey 同名的 id
 * @param column 要解析服务端字段键的列定义
 */
function sortingFieldKey<TRow extends RowData>(column: DataTableColumn<TRow>) {
  if (typeof column.id === 'string') {
    return column.id
  }
  if ('accessorKey' in column && typeof column.accessorKey === 'string') {
    return column.accessorKey
  }
  return undefined
}

/**
 * 把静态列排序声明与后端运行时排序能力取交集，绝不反向开启未声明的列
 * @param columns 当前表格列定义
 * @param sortableFieldKeys 后端当前允许排序的字段键
 */
export function applyRuntimeSortingCapabilities<TRow extends RowData>(
  columns: DataTableColumn<TRow>[],
  sortableFieldKeys: ReadonlySet<string>,
): DataTableColumn<TRow>[] {
  return columns.map((column) => {
    const fieldKey = sortingFieldKey(column)

    const enableSorting = column.enableSorting === true
      && fieldKey != null
      && sortableFieldKeys.has(fieldKey)

    return column.enableSorting === enableSorting
      ? column
      : { ...column, enableSorting }
  })
}
