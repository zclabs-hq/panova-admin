import type { UseTableInitializeReturn } from '@panova/framework/composables/table-filter'
import type { TableKey } from '@panova/framework/constants'
import type { PageState } from '@panova/framework/service/types'
import type { ColumnFiltersState, PaginationState, RowData, SortingState } from '@tanstack/vue-table'
import type { MaybeRefOrGetter, Ref, WritableComputedRef } from 'vue'
import type { TableFilterContext, TableFilterTableContext } from './filter/types'
import type {
  DataTableCellFilter,
  DataTableColumn,
  DataTableRowId,
  DataTableServerMode,
  ServerTableApiParams,
  ServerTableFetchFn,
  UseDataTableCoreOptions,
  UseDataTableCoreReturn,
} from './types'
import { useTableInitialize } from '@panova/framework/composables/table-filter'
import { FILTER_VIEW_TYPE } from '@panova/framework/enums'
import { isForbiddenError } from '@panova/framework/service/request-error'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed, nextTick, ref, shallowRef, toValue, watch } from 'vue'
import { useDataTablePersistence } from './composables/useDataTablePersistence'
import { useServerTableQuery } from './composables/useServerTableQuery'
import { toSearchParamValue } from './filter/cell-filter'
import { createPaginationState, useDataTableCore } from './useDataTableCore'
import { applyRuntimeSortingCapabilities } from './utils/sorting'

/** 组装筛选上下文的工厂；由应用级 composable 注入，通用组件不直接调用业务 API */
export type TableFilterFactory = (setup: TableFilterTableContext) => TableFilterContext

/** 服务端分页表格入参 */
export interface UseServerDataTableOptions<TRow extends RowData, TSearchParams extends object> {
  /** 用于保存列布局的稳定标识，不能包含租户、角色等运行时 ID */
  tableKey: TableKey
  /** Vue Query 基础键；首项为 tableKey，后续可追加租户、角色等查询身份 */
  queryKey?: MaybeRefOrGetter<readonly unknown[]>
  /** 后端分页接口 */
  fetchPage: ServerTableFetchFn<TRow, TSearchParams>
  /** 搜索条件初始值 */
  defaultSearchParams: () => TSearchParams
  /** 首次进入时的搜索条件；重置仍使用 defaultSearchParams */
  initialSearchParams?: TSearchParams
  /** 列定义 */
  columns: MaybeRefOrGetter<DataTableColumn<TRow>[]>
  /** 默认读取 id 并转为字符串；使用其他主键时显式指定 */
  rowId?: DataTableRowId<TRow>
  /** 默认 `client`：列开了排序就排当前页；`server` 交给分页接口，`off` 整表关闭 */
  sortingMode?: DataTableServerMode
  /** 默认 `client`：只筛选当前页的列条件（不涉及工具栏全局搜索）；`server` 交给分页接口，`off` 整表关闭 */
  filteringMode?: DataTableServerMode
  /** 是否持久化列布局；默认 true，设为 false 时纯表格不会触发初始化请求 */
  persistLayout?: boolean
  /** 外部预先创建的统一初始化查询实例，便于页面在建列前共享字段权限与自定义字段 */
  initialization?: UseTableInitializeReturn
  /** 高级筛选上下文工厂；传入后启用高级筛选，由应用层负责字段与视图请求 */
  tableFilter?: TableFilterFactory
  /** 查询总开关；为 false 时，自动查询和手动查询都不发请求 */
  enabled?: MaybeRefOrGetter<boolean>
  /** 是否在初始化时自动查询，默认 true；为 false 时，需在启用条件满足后手动查询 */
  immediate?: boolean
  /** 是否自动插入序号列 */
  showIndex?: MaybeRefOrGetter<boolean>
  /** 子节点读取函数；树形表格传入，普通详情展开不需要配置 */
  getSubRows?: UseDataTableCoreOptions<TRow>['getSubRows']
  /** 按行判断是否允许展开；可限制树节点或详情行 */
  getRowCanExpand?: UseDataTableCoreOptions<TRow>['getRowCanExpand']
  /** 按行判断能否勾选；不能选的行由全选、键盘全选和逐行勾选自动跳过 */
  enableRowSelection?: UseDataTableCoreOptions<TRow>['enableRowSelection']
}

/** 重置服务端表格时的请求控制 */
export interface ServerTableResetOptions {
  /** false 时只重置状态，交给 queryKey 变化触发的自动查询 */
  refetch?: boolean
}

/** 搜索条件里取值为字符串的字段，可以绑定到工具栏搜索框 */
export type ServerTableSearchFieldKey<TSearchParams extends object> = {
  [K in keyof TSearchParams]-?: NonNullable<TSearchParams[K]> extends string ? K : never
}[keyof TSearchParams]

/** 服务端分页表格返回值 */
export interface UseServerDataTableReturn<TRow extends RowData, TSearchParams extends object>
  extends Omit<UseDataTableCoreReturn<TRow>, 'pagination'> {
  /** 页面使用的服务端分页状态，页码从 1 开始 */
  pageState: Readonly<Ref<PageState>>
  /** 当前页数据 */
  data: Ref<TRow[]>
  /** 当前查询是否已有实际结果，包括空页和刷新失败时保留的结果 */
  hasResult: Ref<boolean>
  /** 等待筛选配置、首次结果或正在请求 */
  loading: Ref<boolean>
  /** 最近一次请求错误 */
  error: Ref<unknown>
  /** 搜索条件，直接修改不会自动请求 */
  searchParams: Ref<TSearchParams>
  /**
   * 只读快照：当前已应用的完整列表请求参数
   * 导出等场景复用后自行去掉 pageNo/pageSize，勿另写筛选组装
   */
  getAppliedRequestParams: () => ServerTableApiParams<TSearchParams>
  /**
   * 按已应用的条件刷新当前页，启用条件不满足时不请求
   * immediate 为 false 时，也可用此方法发起首次查询
   */
  refresh: () => Promise<void>
  /** 清空筛选、排序、选中与分页，搜索条件按 defaultSearchParams 重新求值后重新请求 */
  reset: (options?: ServerTableResetOptions) => Promise<void>
  /** 更新搜索条件并回到第一页后重新请求；已绑定搜索框的字段一并去掉首尾空白 */
  updateSearchParams: (patch: Partial<TSearchParams>) => Promise<void>
  /** 提交当前搜索草稿并回到第一页，工具栏搜索框回车或点搜索时调用 */
  search: () => Promise<void>
  /**
   * 把工具栏搜索框绑定到搜索草稿的一个字段，供 `v-model:search` 使用
   * 输入只改草稿；之后无论是搜索框提交还是切换下拉筛选，这个字段都去掉首尾空白再查询
   */
  bindSearchField: (key: ServerTableSearchFieldKey<TSearchParams>) => WritableComputedRef<string>
  /** 开启高级筛选时返回，业务表格在工具栏显式挂载通用组件 */
  tableFilter?: TableFilterContext
  /** 统一表格初始化查询实例（关闭布局持久化且未启用筛选时为空） */
  initialization?: UseTableInitializeReturn
}

/**
 * 生成基础查询键，动态列表可在表格标识后追加查询身份
 * @param options 包含表格标识与查询身份的配置
 */
function createBaseQueryKey(options: Pick<UseServerDataTableOptions<RowData, object>, 'tableKey' | 'queryKey'>) {
  let hasWarned = false
  return computed<readonly unknown[]>(() => {
    const queryKey = options.queryKey == null
      ? [options.tableKey]
      : toValue(options.queryKey)

    if (
      import.meta.env.DEV
        && !hasWarned
        && (queryKey.length === 0 || queryKey[0] !== options.tableKey)
    ) {
      hasWarned = true
      console.warn(
        `[数据表格] 查询键（queryKey）应以表格标识（tableKey）"${options.tableKey}" 开头。表格标识用于区分列布局，动态条件请放在后续位置。`,
      )
    }
    return queryKey
  })
}

/**
 * 将泛型值放在 shallowRef 对象的 current 字段中，保持原有类型，避免 Vue 深层解包
 * @param initialValue 初始值
 */
function createShallowStateRef<TValue>(initialValue: TValue): Ref<TValue> {
  // 更新时替换整个对象，让 shallowRef 通知订阅者
  const stateCell = shallowRef({ current: initialValue })

  return computed({
    get: () => stateCell.value.current,
    set: (current) => {
      stateCell.value = { current }
    },
  })
}

/**
 * 默认使用接口返回的稳定主键，缺少 id 时要求调用方指定 rowId
 * @param row 当前行原始数据
 */
function defaultRowId(row: unknown): string {
  if (row != null && typeof row === 'object' && 'id' in row) {
    const id = row.id

    if ((typeof id === 'string' && id.length > 0) || (typeof id === 'number' && Number.isFinite(id))) {
      return String(id)
    }
  }
  throw new Error('[数据表格] 行数据缺少有效 id，请配置 rowId')
}

/**
 * 组合服务端分页、表格状态、列布局持久化和可选高级筛选
 * @param options 服务端表格的列、查询和筛选配置
 */
export function useServerDataTable<TRow extends RowData, TSearchParams extends object>(
  options: UseServerDataTableOptions<TRow, TSearchParams>,
): UseServerDataTableReturn<TRow, TSearchParams> {
  if (options.tableKey.trim().length === 0) {
    throw new Error('[数据表格] 表格标识（tableKey）不能为空')
  }

  /** 搜索草稿与已应用条件分离 */
  const searchParams = createShallowStateRef<TSearchParams>(options.initialSearchParams ?? options.defaultSearchParams())

  /** 分页、排序、列筛选由查询层和表格核心共用；先建好交给查询层，再把查询结果交给核心层 */
  const tablePagination = ref<PaginationState>(createPaginationState())

  /** 列排序状态 */
  const sorting = ref<SortingState>([])

  /** 列筛选状态 */
  const columnFilters = ref<ColumnFiltersState>([])

  /** 包含表格身份的基础查询键 */
  const baseQueryKey = createBaseQueryKey(options)

  /** 当前表格的排序处理模式 */
  const sortingMode = options.sortingMode ?? 'client'

  /** 当前表格的列筛选处理模式 */
  const filteringMode = options.filteringMode ?? 'client'

  /** 是否由服务端接口处理排序 */
  const usesServerSorting = sortingMode === 'server'

  /** 是否由服务端接口处理列筛选 */
  const usesServerFiltering = filteringMode === 'server'

  /** 是否启用列布局持久化 */
  const shouldPersistLayout = options.persistLayout !== false

  /** 手动表格在第一次查询时同时启用初始化和分页 */
  const { state: started, setTrue: startQuery } = useBoolean(options.immediate !== false)

  const active = computed(() => started.value && toValue(options.enabled) !== false)

  /** 与筛选和布局持久化共用的统一初始化查询实例 */
  const initialization = options.initialization
    ?? (shouldPersistLayout || options.tableFilter != null
      ? useTableInitialize(options.tableKey, {
          enabled: active,
        })
      : undefined)

  /** 高级筛选上下文，回到第一页时只改分页状态 */
  const tableFilter = options.tableFilter && initialization != null
    ? options.tableFilter({
        tableKey: options.tableKey,
        sorting,
        resetPagination: () => {
          tablePagination.value = createPaginationState()
        },
        initialization,
      })
    : undefined

  /** 表头只开放页面和后端都允许排序的列 */
  const columns = computed(() => tableFilter == null
    ? toValue(options.columns)
    : applyRuntimeSortingCapabilities(toValue(options.columns), tableFilter.sortableFieldKeys.value),
  )

  /** 筛选配置就绪且外部允许时才能请求 */
  const queryEnabled = computed(() =>
    active.value
    && !isForbiddenError(initialization?.error.value)
    && (tableFilter?.canQuery.value ?? true),
  )

  /**
   * 自动查询先恢复筛选配置，等待期间也归入加载状态，避免提前显示空态；
   * 外部禁用或等待手动查询时保持空闲
   */
  const preparingQuery = computed(() =>
    active.value && tableFilter?.metadataLoading.value === true,
  )

  /** 使用已应用条件的分页查询 */
  const tableQuery = useServerTableQuery<TRow, TSearchParams>({
    queryKey: baseQueryKey,
    meta: initialization?.meta,
    fetchPage: options.fetchPage,
    searchParams,
    pagination: tablePagination,
    sorting,
    columnFilters,
    sortingMode,
    filteringMode,
    enabled: queryEnabled,
    filter: tableFilter?.requestFilter,
    queryParams: tableFilter?.queryParams,
  })

  // 高级筛选编译错误可携带规则路径；其余查询错误仍由通用错误处理展示
  watch(tableQuery.error, (error) => {
    if (error != null) {
      tableFilter?.handleQueryError(error)
    }
  })

  /**
   * 手写搜索条件：列 id 已是草稿的键时，按该键当前类型写入，不发请求
   * @param columnId 待填入手写搜索条件的列 ID
   * @param value 右键单元格的原始值
   */
  function fillCustomSearchParam(columnId: string, value: unknown) {
    const currentParams = searchParams.value

    if (!Object.hasOwn(currentParams, columnId)) {
      return false
    }

    const converted = toSearchParamValue(Reflect.get(currentParams, columnId), value)

    if (converted === undefined) {
      return false
    }

    const nextParams = { ...currentParams }

    Reflect.set(nextParams, columnId, converted)
    searchParams.value = nextParams
    return true
  }

  /** 右键填入筛选所用的能力入口 */
  const cellFilter: DataTableCellFilter = {
    enabled: () => tableFilter == null
      ? Object.keys(searchParams.value).length > 0
      : tableFilter.mode.value === FILTER_VIEW_TYPE.BASIC,
    fill: (columnId, value) => tableFilter == null
      ? fillCustomSearchParam(columnId, value)
      : tableFilter.fillBasicCell(columnId, value),
  }

  /** 筛选配置和首屏数据就绪前都显示加载状态 */
  const loading = computed(() => preparingQuery.value || tableQuery.loading.value || tableQuery.firstLoading.value)

  /** 首次加载失败时显示错误，刷新失败时保留上次结果，重试沿用已应用的条件 */
  function serverQuery() {
    return {
      failed: !loading.value && tableQuery.error.value != null,
      hasResult: tableQuery.hasResult.value,
      retry: refresh,
    }
  }

  /** 服务端数据表格的统一 TanStack 状态 */
  const tableCore = useDataTableCore<TRow>({
    data: tableQuery.data,
    columns,
    rowCount: tableQuery.total,
    rowId: options.rowId ?? defaultRowId,
    showIndex: options.showIndex,
    state: { pagination: tablePagination, sorting, columnFilters },
    getSubRows: options.getSubRows,
    getRowCanExpand: options.getRowCanExpand,
    enableRowSelection: options.enableRowSelection,
    paginationMode: 'server',
    enableSorting: sortingMode !== 'off',
    enableColumnFilters: filteringMode !== 'off',
    manualSorting: usesServerSorting,
    // 只关闭当前页列筛选；全局搜索仍由 core 在当前页单独应用
    manualFiltering: usesServerFiltering,
    meta: { cellFilter, serverQuery },
  })

  // 对外返回从 1 开始的分页状态，不再暴露从 0 开始的内部分页状态
  const { pagination: _tablePagination, ...tableCoreReturn } = tableCore

  if (shouldPersistLayout && initialization != null) {
    useDataTablePersistence({
      table: tableCore.table,
      tableKey: options.tableKey,
      initialization,
    })
  }

  /** 页面展示用的分页状态，pageNo 从 1 开始，与后端 PageResult 一致 */
  const pageState = computed<PageState>(() => ({
    // 表格的 pageIndex 从 0 开始，页面显示的 pageNo 从 1 开始，加 1 换算
    pageNo: tablePagination.value.pageIndex + 1,
    pageSize: tablePagination.value.pageSize,
    total: tableQuery.total.value,
    totalPages: tableQuery.totalPages.value
      ?? Math.max(1, Math.ceil(tableQuery.total.value / tablePagination.value.pageSize)),
  }))

  // 选中状态仅限当前页；翻页时清空，避免界面看起来支持跨页批量操作
  watch(
    [
      () => tablePagination.value.pageIndex,
      () => tablePagination.value.pageSize,
    ],
    () => {
      tableCore.clearRowSelection()
    },
  )

  /** 按已应用条件刷新；手动首次查询遇到初始化尚未完成时先等待就绪，避免丢弃首次查询 */
  async function refresh() {
    if (toValue(options.enabled) === false) {
      return
    }

    const waitingForFields = tableFilter && (!tableFilter.ready.value || tableFilter.metadataLoading.value || tableFilter.metadataError.value != null)

    startQuery()
    if (initialization && (waitingForFields || initialization.hasLayoutConflict() || initialization.isError.value)) {
      const scopeKey = initialization.scopeKey.value

      await initialization.refetch({ cancelRefetch: false })
      await nextTick()
      if (scopeKey !== initialization.scopeKey.value || !queryEnabled.value) {
        return
      }
      // 字段就绪会自动发出首屏请求，若已完成则不重复查询
      if (waitingForFields && !tableQuery.loading.value) {
        return
      }
    }
    await tableQuery.refetch()
  }

  /**
   * 恢复默认搜索条件和表格状态
   * @param resetOptions 是否由调用方另行触发查询
   */
  async function reset(resetOptions?: ServerTableResetOptions) {
    // 默认条件可能取决于当前组织或租户，因此每次重置都重新计算
    tableQuery.resetSearchParams(options.defaultSearchParams())
    tableCore.clearRowSelection()
    tableCore.clearSorting()
    tableCore.clearColumnFilters()
    tableCore.clearGlobalFilter()
    tableCore.resetPagination()
    tableFilter?.clearFilter()
    if (resetOptions?.refetch !== false) {
      await refresh()
    }
  }

  /** 已绑定工具栏搜索框的字段，应用条件时统一去掉首尾空白 */
  const searchFieldKeys = new Set<ServerTableSearchFieldKey<TSearchParams>>()

  /**
   * 给本次要应用的条件补上去掉首尾空白的搜索框字段；补丁里没有的字段取草稿值，草稿随之更新
   * @param patch 要应用的局部搜索条件
   * @returns 补齐后的局部搜索条件
   */
  function trimSearchFields(patch: Partial<TSearchParams>): Partial<TSearchParams> {
    const next: Partial<TSearchParams> = { ...patch }

    for (const key of searchFieldKeys) {
      const value = key in patch
        ? patch[key]
        : searchParams.value[key]

      if (typeof value === 'string') {
        // eslint-disable-next-line panova-source/no-type-assertion -- trim() 返回 string，TS 认不回泛型索引类型 TSearchParams[typeof key]；去掉首尾空白后仍是这个字段原来的文本值
        next[key] = value.trim() as TSearchParams[typeof key]
      }
    }
    return next
  }

  /**
   * 应用部分搜索条件，并重置页码和旧结果的选中状态
   * @param patch 要应用的局部搜索条件
   */
  async function updateSearchParams(patch: Partial<TSearchParams>) {
    tableQuery.updateSearchParams(trimSearchFields(patch))
    tableCore.clearRowSelection()
    await refresh()
  }

  /** 提交当前搜索草稿 */
  async function search() {
    await updateSearchParams({})
  }

  /**
   * 搜索框与草稿字段双向绑定，输入过程保留空白，提交时再去掉
   * @param key 搜索条件中取值为字符串的字段
   * @returns 可写引用
   */
  function bindSearchField(key: ServerTableSearchFieldKey<TSearchParams>): WritableComputedRef<string> {
    searchFieldKeys.add(key)
    return computed({
      get: () => {
        const value = searchParams.value[key]

        return typeof value === 'string'
          ? value
          : ''
      },
      set: (value: string) => {
        searchParams.value = { ...searchParams.value, [key]: value }
      },
    })
  }

  return {
    ...tableCoreReturn,
    pageState,
    data: tableQuery.data,
    hasResult: tableQuery.hasResult,
    loading,
    error: tableQuery.error,
    searchParams,
    getAppliedRequestParams: tableQuery.getAppliedRequestParams,
    refresh,
    reset,
    updateSearchParams,
    search,
    bindSearchField,
    tableFilter,
    initialization,
  }
}
