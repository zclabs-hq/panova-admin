import type { FilterGroup } from '@panova/framework/service/api'
import type { ColumnFiltersState, PaginationState, SortingState } from '@tanstack/vue-table'
import type { ServerTableApiParams } from '../types'
import { cloneFilterPayload } from '../filter/filter-payload'
import { toTableSortRules } from './sorting'

/** 组装服务端列表请求所需的受控状态 */
export interface ServerTableRequestState {
  /** TanStack 内部分页状态 */
  pagination: PaginationState
  /** 服务端排序开关 */
  serverSorting: boolean
  /** TanStack 内部排序状态 */
  sorting?: SortingState
  /** 服务端列筛选开关 */
  serverFiltering: boolean
  /** 列筛选状态 */
  columnFilters?: ColumnFiltersState
  /** 已应用的高级筛选 */
  filter?: FilterGroup
  /** 写入分页请求体的查询参数 */
  queryParams?: Record<string, unknown>
}

/**
 * 纯函数：把已应用的基础条件和表格状态转为后端分页协议
 * @param searchParams 已经应用的页面搜索条件
 * @param state 当前表格分页、排序和筛选状态
 */
export function createServerTableRequestParams<TParams extends object>(
  searchParams: TParams,
  state: ServerTableRequestState,
): ServerTableApiParams<TParams> {
  const params: ServerTableApiParams<TParams> = {
    ...searchParams,
    // 表格的 pageIndex 从 0 开始，后端的 pageNo 从 1 开始，请求时加 1
    pageNo: state.pagination.pageIndex + 1,
    pageSize: state.pagination.pageSize,
  }

  if (state.queryParams != null) {
    Object.assign(params, state.queryParams)
  }

  if (state.serverSorting && state.sorting?.length) {
    params.sorting = toTableSortRules(state.sorting)
  }
  if (state.serverFiltering && state.columnFilters?.length) {
    params.columnFilters = cloneFilterPayload(state.columnFilters)
  }
  if (state.filter != null) {
    params.filter = cloneFilterPayload(state.filter)
  }
  return params
}
