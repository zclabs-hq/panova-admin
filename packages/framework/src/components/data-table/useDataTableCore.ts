import type {
  ColumnFiltersState,
  ColumnOrderState,
  ColumnPinningState,
  columnResizingState as ColumnResizingState,
  ColumnSizingState,
  ColumnVisibilityState,
  ExpandedState,
  GroupingState,
  OnChangeFn,
  PaginationState,
  RowData,
  RowPinningState,
  RowSelectionState,
  SortingState,
} from '@tanstack/vue-table'
import type { Ref } from 'vue'
import type { DataTableColumn, DataTableRowInstance, UseDataTableCoreOptions, UseDataTableCoreReturn } from './types'
import { DEFAULT_PAGINATION } from '@panova/framework/constants'
import { useViewport } from '@panova/utils/composables/useViewport'
import { EMPTY_VALUE_PLACEHOLDER, toDisplayText } from '@panova/utils/display'
import { functionalUpdate, useTable } from '@tanstack/vue-table'
import { computed, ref, toValue } from 'vue'
import { getColumnDefinitionId, limitMobileActionsWidth, normalizeSystemColumns } from './utils/column'
import { snapColumnWidths } from './utils/column-width'
import { dataTableFeatures } from './utils/features'
import { applyClientGlobalFilter } from './utils/global-filter'
import { pinnedSide } from './utils/pinning'
import { INDEX_COLUMN_ID, indexColumn } from './utils/system-column'

/** 拖动与恢复列宽时的步长 */
const COLUMN_SIZE_STEP = 5

/**
 * 将 TanStack Table 的状态变化写回 Vue ref，保持两边状态同源
 *
 * @param state 接收变化的 Vue ref
 * @returns 可直接挂到 TanStack Table `on*Change` 上的回调
 */
function bindState<TValue>(state: Ref<TValue>): OnChangeFn<TValue> {
  return (updater) => {
    state.value = functionalUpdate(updater, state.value)
  }
}

/**
 * 生成默认分页状态；TanStack Table 的页码从 0 开始
 *
 * @param initial 调用方指定的初始分页，缺省项用项目默认值补齐
 * @returns 完整的初始分页状态
 */
export function createPaginationState(initial?: Partial<PaginationState>): PaginationState {
  return {
    // 默认页码 PAGE_NO 按后端约定从 1 开始，减 1 得到表格从 0 开始的 pageIndex
    pageIndex: initial?.pageIndex ?? DEFAULT_PAGINATION.PAGE_NO - 1,
    pageSize: initial?.pageSize ?? DEFAULT_PAGINATION.PAGE_SIZE,
  }
}

/**
 * 判断列集合中是否已包含序号列，按内置 id 或 meta.kind 识别
 *
 * @param columns 待检查的列定义
 * @returns 已包含序号列时返回 true
 */
function hasIndexColumn<TRow extends RowData>(columns: DataTableColumn<TRow>[]) {
  return columns.some(column =>
    getColumnDefinitionId(column) === INDEX_COLUMN_ID || column.meta?.kind === 'index',
  )
}

/**
 * 按 showIndex 增删序号列，自动序号列放在其他系统列之后
 *
 * @param columns 原始列定义
 * @param pagination 分页状态，序号按页偏移累计
 * @param showIndex 是否展示序号列，false 时会连同调用方自带的序号列一起剔除
 * @returns 处理后的完整列定义
 */
function createColumnsWithIndex<TRow extends RowData>(
  columns: DataTableColumn<TRow>[],
  pagination: Ref<PaginationState>,
  showIndex: boolean,
) {
  if (!showIndex) {
    return columns.filter(column =>
      getColumnDefinitionId(column) !== INDEX_COLUMN_ID && column.meta?.kind !== 'index',
    )
  }

  if (hasIndexColumn(columns))
    return columns

  const pagedIndexColumn = indexColumn<TRow>({ pagination })

  const insertionIndex = columns.findIndex(column => column.meta?.kind !== 'drag' && column.meta?.kind !== 'selection')

  const targetIndex = insertionIndex === -1
    ? columns.length
    : insertionIndex

  return [
    ...columns.slice(0, targetIndex),
    pagedIndexColumn,
    ...columns.slice(targetIndex),
  ]
}

/**
 * 合并固定列配置，系统列优先，业务列按 fixed 设置
 *
 * @param columns 解析后的列定义
 * @param initial 调用方传入的初始固定列状态，只追加、不覆盖系统列
 * @returns 合并后的固定列状态
 */
function createColumnPinning<TRow extends RowData>(
  columns: DataTableColumn<TRow>[],
  initial?: Partial<ColumnPinningState>,
): ColumnPinningState {
  const start = new Set<string>()

  const end = new Set<string>()

  for (const column of columns) {
    const id = getColumnDefinitionId(column)

    if (!id)
      continue

    const side = pinnedSide(column)

    if (side === 'start')
      start.add(id)
    else if (side === 'end')
      end.add(id)
  }
  initial?.start?.forEach(id => start.add(id))
  initial?.end?.forEach(id => end.add(id))

  return {
    start: Array.from(start),
    end: Array.from(end),
  }
}

/**
 * 普通表格默认允许展开，树形表格按子行判断，调用方可追加限制
 *
 * @param getRowCanExpand 调用方提供的逐行判断
 * @param hasSubRows 是否提供 `getSubRows`
 * @returns 传给 TanStack 的 `getRowCanExpand`，或返回 undefined 使用默认规则
 */
function rowCanExpand<TRow extends RowData>(
  getRowCanExpand: UseDataTableCoreOptions<TRow>['getRowCanExpand'],
  hasSubRows: boolean,
): ((row: DataTableRowInstance<TRow>) => boolean) | undefined {
  if (getRowCanExpand)
    return getRowCanExpand
  if (!hasSubRows)
    return () => true
  return undefined
}

/**
 * 创建表格实例，并集中管理分页、排序、筛选和列布局等状态
 *
 * @param options 表格配置，各字段含义见 {@link UseDataTableCoreOptions}
 * @returns TanStack Table 实例、各受控状态 ref 与状态重置方法
 */
export function useDataTableCore<TRow extends RowData>(
  options: UseDataTableCoreOptions<TRow>,
): UseDataTableCoreReturn<TRow> {
  // 表格状态由 Vue ref 保存，通过 state getter 读入表格实例，再由 on*Change 回写
  // 持久化、服务端查询和页面逻辑都直接复用这些 ref，状态只有一个来源
  const {
    pagination = ref<PaginationState>(createPaginationState(options.initialPagination)),
    sorting = ref<SortingState>([]),
    columnFilters = ref<ColumnFiltersState>([]),
  } = options.state ?? {}

  /** 重置分页时恢复的初始状态 */
  const initialPagination: PaginationState = { ...pagination.value }

  /** 当前行选择状态 */
  const rowSelection = ref<RowSelectionState>({})

  /** 当前页全局搜索值 */
  const globalFilter = ref<unknown>('')

  /** 当前展开行状态 */
  const expanded = ref<ExpandedState>(options.initialExpanded ?? {})

  /** 置顶和置底行状态 */
  const rowPinning = ref<RowPinningState>({ top: [], bottom: [] })

  /** 当前行分组状态 */
  const grouping = ref<GroupingState>([])

  /** 用户调整后的列顺序 */
  const columnOrder = ref<ColumnOrderState>([])

  /** 用户调整后的列显隐状态 */
  const columnVisibility = ref<ColumnVisibilityState>({})

  /** 用户调整后的列宽 */
  const columnSizing = ref<ColumnSizingState>({})

  /** 当前列宽拖动过程状态 */
  const columnResizing = ref<ColumnResizingState>({
    columnSizingStart: [],
    deltaOffset: null,
    deltaPercentage: null,
    isResizingColumn: false,
    startOffset: null,
    startSize: null,
  })

  // 只有浏览器分页才由表格截取当前页；不分页和服务端分页都直接显示传入的全部行
  const manualPagination = options.paginationMode !== 'client'

  const manualSorting = options.manualSorting ?? false

  // 移动端收窄操作列，桌面端沿用页面配置
  const { isMobile } = useViewport()

  /** 系统列与业务列合并后的当前列定义 */
  const normalizedColumns = computed(() => {
    const columns = normalizeSystemColumns(
      createColumnsWithIndex(
        toValue(options.columns),
        pagination,
        toValue(options.showIndex) !== false,
      ),
    )

    return isMobile.value
      ? limitMobileActionsWidth(columns)
      : columns
  })

  // 固定列仅初始化一次，避免覆盖后续用户调整
  const columnPinning = ref<ColumnPinningState>(
    createColumnPinning(normalizedColumns.value, options.initialColumnPinning),
  )

  const manualFiltering = options.manualFiltering ?? false

  const enableGlobalFilter = options.enableGlobalFilter ?? true

  // 列筛选交给服务端时 TanStack 会连全局搜索一起跳过，这里只补回当前页全局搜索
  const tableRows = computed(() => {
    const rows = toValue(options.data)

    if (!manualFiltering || !enableGlobalFilter) {
      return rows
    }
    return applyClientGlobalFilter(
      rows,
      normalizedColumns.value,
      String(globalFilter.value ?? ''),
    )
  })

  // 将上面的表格状态和 TanStack Table 连接起来
  const table = useTable({
    features: dataTableFeatures,
    get data() { return tableRows.value },
    get columns() { return normalizedColumns.value },
    get rowCount() { return toValue(options.rowCount) },
    renderFallbackValue: EMPTY_VALUE_PLACEHOLDER,
    state: {
      get pagination() { return pagination.value },
      get rowSelection() { return rowSelection.value },
      get sorting() { return sorting.value },
      get columnFilters() { return columnFilters.value },
      get globalFilter() { return globalFilter.value },
      get expanded() { return expanded.value },
      get rowPinning() { return rowPinning.value },
      get grouping() { return grouping.value },
      get columnOrder() { return columnOrder.value },
      get columnPinning() { return columnPinning.value },
      get columnVisibility() { return columnVisibility.value },
      get columnSizing() { return columnSizing.value },
      get columnResizing() { return columnResizing.value },
    },
    enableRowSelection: options.enableRowSelection ?? true,
    enableMultiRowSelection: options.enableMultiRowSelection ?? true,
    enableRowPinning: options.enableRowPinning ?? false,
    keepPinnedRows: true,
    enableGlobalFilter,
    enableColumnResizing: options.enableColumnResizing ?? true,
    // `onChange` 会在拖动时不断重绘整张表，改成松手后一次更新列宽
    columnResizeMode: 'onEnd',
    enableGrouping: options.enableGrouping ?? false,
    manualPagination,
    manualSorting,
    manualFiltering,
    autoResetExpanded: options.autoResetExpanded,
    get enableSorting() { return toValue(options.enableSorting) !== false },
    get enableColumnFilters() { return toValue(options.enableColumnFilters) !== false },
    defaultColumn: {
      cell: context => toDisplayText(context.getValue()),
      enableColumnFilter: false,
      enableHiding: true,
      enableSorting: false,
    },
    meta: options.meta,
    getRowId: options.rowId,
    getRowCanExpand: rowCanExpand<TRow>(options.getRowCanExpand, !!options.getSubRows),
    getSubRows: options.getSubRows,
    onPaginationChange: bindState(pagination),
    onRowSelectionChange: bindState(rowSelection),
    onSortingChange: bindState(sorting),
    onColumnFiltersChange: bindState(columnFilters),
    onGlobalFilterChange: bindState(globalFilter),
    onExpandedChange: bindState(expanded),
    onRowPinningChange: bindState(rowPinning),
    onGroupingChange: bindState(grouping),
    onColumnOrderChange: bindState(columnOrder),
    onColumnPinningChange: bindState(columnPinning),
    onColumnVisibilityChange: bindState(columnVisibility),
    onColumnSizingChange: (updater) => {
      columnSizing.value = snapColumnWidths(functionalUpdate(updater, columnSizing.value), COLUMN_SIZE_STEP)
    },
    onColumnResizingChange: bindState(columnResizing),
  })

  /** 当前筛选结果中已勾选的原始行数据 */
  const selectedRows = computed<TRow[]>(() =>
    table.getFilteredSelectedRowModel().rows.map(row => row.original),
  )

  /** 当前筛选结果中已勾选的行 ID；由 `rowId` 决定，服务端表格默认取 `row.id` */
  const selectedIds = computed<string[]>(() =>
    table.getFilteredSelectedRowModel().rows.map(row => row.id),
  )

  /**
   * 合并修改分页状态；会先读取当前值，因此不要在 watchEffect / computed 中调用
   *
   * @param patch 要修改的分页字段
   */
  function updatePagination(patch: Partial<PaginationState>) {
    pagination.value = {
      ...pagination.value,
      ...patch,
    }
  }

  /**
   * 直接替换完整分页状态；不读取旧值，适合在 watchEffect / computed 中重置分页
   *
   * @param next 完整的新分页状态
   */
  function setPagination(next: PaginationState) {
    pagination.value = next
  }

  /** 恢复到初始分页状态 */
  function resetPagination() {
    pagination.value = { ...initialPagination }
  }

  /** 清空行选中状态 */
  function clearRowSelection() {
    rowSelection.value = {}
  }

  /** 清空排序状态 */
  function clearSorting() {
    sorting.value = []
  }

  /** 清空列过滤状态 */
  function clearColumnFilters() {
    columnFilters.value = []
  }

  /** 清空全局过滤状态 */
  function clearGlobalFilter() {
    globalFilter.value = ''
  }

  /** 清空展开状态 */
  function clearExpanded() {
    expanded.value = {}
  }

  /** 清空行置顶状态 */
  function clearRowPinning() {
    rowPinning.value = { top: [], bottom: [] }
  }

  /** 清空分组状态 */
  function clearGrouping() {
    grouping.value = []
  }

  /** 清空列宽状态 */
  function clearColumnSizing() {
    columnSizing.value = {}
  }

  return {
    table,
    selectedRows,
    selectedIds,
    pagination,
    rowSelection,
    sorting,
    columnFilters,
    globalFilter,
    expanded,
    rowPinning,
    grouping,
    columnOrder,
    columnPinning,
    columnVisibility,
    columnSizing,
    columnResizing,
    updatePagination,
    setPagination,
    resetPagination,
    clearRowSelection,
    clearSorting,
    clearColumnFilters,
    clearGlobalFilter,
    clearExpanded,
    clearRowPinning,
    clearGrouping,
    clearColumnSizing,
  }
}
