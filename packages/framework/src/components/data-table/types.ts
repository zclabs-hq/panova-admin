import type { FilterGroup, TableSortRule } from '@panova/framework/service/api'
import type { PageParams, PageResult } from '@panova/framework/service/types'
import type { QueryMeta } from '@tanstack/vue-query'
import type {
  Cell,
  CellContext,
  CellData,
  Column,
  ColumnDef,
  ColumnFiltersState,
  ColumnOrderState,
  ColumnPinningState,
  columnResizingState as ColumnResizingState,
  ColumnSizingState,
  ColumnVisibilityState,
  ExpandedState,
  GroupingState,
  Header,
  HeaderContext,
  PaginationState,
  Row,
  RowData,
  RowPinningState,
  RowSelectionState,
  SortingState,
  Table,
  TableFeatures,
  TableMeta,
} from '@tanstack/vue-table'
import type { Component, ComputedRef, HTMLAttributes, MaybeRefOrGetter, Ref } from 'vue'
import type { DataTableFeatures } from './utils/features'

/** 绑定统一特性集的表格实例类型 */
export type DataTableInstance<TRow extends RowData> = Table<DataTableFeatures, TRow>

/** 表格行实例类型 */
export type DataTableRowInstance<TRow extends RowData> = Row<DataTableFeatures, TRow>

/** 表格单元格实例类型 */
export type DataTableCellInstance<TRow extends RowData, TValue = unknown> = Cell<DataTableFeatures, TRow, TValue>

/** 表格列实例类型 */
export type DataTableColumnInstance<TRow extends RowData, TValue = unknown> = Column<DataTableFeatures, TRow, TValue>

/** 表格表头实例类型 */
export type DataTableHeaderInstance<TRow extends RowData, TValue = unknown> = Header<DataTableFeatures, TRow, TValue>

/** 单元格渲染上下文类型 */
export type DataTableCellContext<TRow extends RowData, TValue = unknown> = CellContext<DataTableFeatures, TRow, TValue>

/** 表头渲染上下文类型 */
export type DataTableHeaderContext<TRow extends RowData, TValue = unknown> = HeaderContext<DataTableFeatures, TRow, TValue>

/** 固定列方向：`start` 表示起始侧，`end` 表示结束侧 */
export type DataTableColumnFixed = 'start' | 'end'

/** 数据表格的列定义 */
export type DataTableColumn<TRow extends RowData> = ColumnDef<DataTableFeatures, TRow, unknown> & {
  /** 固定列方向 */
  fixed?: DataTableColumnFixed
}

/** 内置列过滤器类型 */
export type DataTableFilterVariant = 'text' | 'select' | 'range' | 'date'

/** 内置选项过滤器支持的值类型 */
export type DataTableFilterValue = string | number | boolean

/** 表格密度 */
export type DataTableDensity = 'sm' | 'md' | 'lg'

/** 列内容水平对齐方式 */
export type DataTableAlign = 'left' | 'center' | 'right'

/**
 * 整表排序、筛选或分页由谁做：`off` 关闭，`client` 在浏览器处理，`server` 交给分页接口
 * 排序和筛选还要列自己开 `enableSorting` / `enableColumnFilter` 才会出图标；分页为 `off` 时显示全部行
 */
export type DataTableServerMode = 'off' | 'client' | 'server'

/** 虚拟滚动配置 */
export interface DataTableVirtualScrollConfig {
  /** 是否启用虚拟滚动 */
  enabled: boolean
  /** 启用阈值 */
  gt: number
  /** 单行预估高度 */
  estimatedSize: number
  /** 视口上下额外渲染的行数 */
  overscan: number
}

/** 页脚统计支持的函数名 */
export type DataTableAggregationFn =
  | 'sum'
  | 'mean'
  | 'median'
  | 'min'
  | 'max'
  | 'count'
  | 'unique'
  | 'uniqueCount'

/** 列筛选的下拉选项 */
export interface DataTableFilterOption {
  /** 选项展示文案 */
  label: string
  /** 选项值 */
  value: DataTableFilterValue
}

/** 行主键读取函数 */
export type DataTableRowId<TRow extends RowData> = (
  row: TRow,
  index: number,
  parent?: DataTableRowInstance<TRow>,
) => string

/** 表格核心受控状态 */
export interface DataTableCoreState {
  /** 受控分页状态 */
  pagination: Ref<PaginationState>
  /** 受控行选中状态 */
  rowSelection: Ref<RowSelectionState>
  /** 受控排序状态 */
  sorting: Ref<SortingState>
  /** 受控列过滤状态 */
  columnFilters: Ref<ColumnFiltersState>
  /** 受控全局过滤状态 */
  globalFilter: Ref<unknown>
  /** 受控展开状态 */
  expanded: Ref<ExpandedState>
  /** 受控行置顶状态 */
  rowPinning: Ref<RowPinningState>
  /** 受控分组状态 */
  grouping: Ref<GroupingState>
  /** 受控列顺序状态 */
  columnOrder: Ref<ColumnOrderState>
  /** 受控固定列状态 */
  columnPinning: Ref<ColumnPinningState>
  /** 受控列显隐状态 */
  columnVisibility: Ref<ColumnVisibilityState>
  /** 受控列宽状态 */
  columnSizing: Ref<ColumnSizingState>
  /** 受控列宽拖拽状态 */
  columnResizing: Ref<ColumnResizingState>
}

/** `useDataTableCore` 的参数 */
export interface UseDataTableCoreOptions<TRow extends RowData> {
  /** 表格数据源 */
  data: MaybeRefOrGetter<TRow[]>
  /** 列定义数组 */
  columns: MaybeRefOrGetter<DataTableColumn<TRow>[]>
  /** 是否由核心层自动注入序号列 */
  showIndex?: MaybeRefOrGetter<boolean>
  /** 服务端分页总数 */
  rowCount?: MaybeRefOrGetter<number | undefined>
  /** 行主键读取函数 */
  rowId?: DataTableRowId<TRow>
  /**
   * 由调用方先建好的分页、排序和列筛选状态，不传时由核心层创建
   * 服务端表格的查询层要先拿到这些状态，才能把查询结果交给核心层
   */
  state?: Pick<DataTableCoreState, 'pagination' | 'sorting' | 'columnFilters'>
  /** 初始分页状态；传了 `state` 时以其中的分页为准 */
  initialPagination?: Partial<PaginationState>
  /** 初始展开状态 */
  initialExpanded?: ExpandedState
  /** 数据变化时是否重置展开状态 */
  autoResetExpanded?: boolean
  /** 初始固定列；可只传 start 或 end 一侧，另一侧按空处理 */
  initialColumnPinning?: Partial<ColumnPinningState>
  /** 行选择开关 */
  enableRowSelection?: boolean | ((row: DataTableRowInstance<TRow>) => boolean)
  /** 是否允许多选 */
  enableMultiRowSelection?: boolean
  /** 行置顶开关 */
  enableRowPinning?: boolean
  /** 全局过滤开关 */
  enableGlobalFilter?: boolean
  /** 列宽拖拽开关 */
  enableColumnResizing?: boolean
  /** 分组开关 */
  enableGrouping?: boolean
  /** 子节点读取函数 */
  getSubRows?: (row: TRow, index: number) => TRow[] | undefined
  /** 按行判断是否允许展开；未提供子节点读取函数时默认允许，用于详情插槽 */
  getRowCanExpand?: (row: DataTableRowInstance<TRow>) => boolean
  /** 默认 `off` 显示全部行；`client` 按分页状态截取当前页，`server` 表示数据已由接口分好页 */
  paginationMode?: DataTableServerMode
  /** 服务端排序开关 */
  manualSorting?: boolean
  /** 关掉 TanStack 本地列筛选；全局搜索不受此开关影响，仍会筛当前页 */
  manualFiltering?: boolean
  /** 整表排序开关；关掉后，列上的 `enableSorting` 也不再生效 */
  enableSorting?: MaybeRefOrGetter<boolean>
  /** 整表列筛选开关；关掉后，列上的 `enableColumnFilter` 也不再生效 */
  enableColumnFilters?: MaybeRefOrGetter<boolean>
  /**
   * 传给 TanStack Table 的表格级扩展
   * 右键“填入筛选”通过 `cellFilter` 提供；不传则菜单不显示该项
   */
  meta?: TableMeta<DataTableFeatures, TRow>
}

/** `useDataTableCore` 的返回值 */
export interface UseDataTableCoreReturn<TRow extends RowData> extends DataTableCoreState {
  /** TanStack Table 实例 */
  table: DataTableInstance<TRow>
  /** 当前筛选结果中已勾选的原始行数据 */
  selectedRows: ComputedRef<TRow[]>
  /** 当前筛选结果中已勾选的行 ID；由 `rowId` 决定，服务端表格默认取 `row.id` */
  selectedIds: ComputedRef<string[]>
  /** 合并修改分页状态；会先读取当前值，不要在 watchEffect / computed 中调用 */
  updatePagination: (patch: Partial<PaginationState>) => void
  /** 直接替换完整分页状态；不读取旧值，适合在 watchEffect / computed 中重置分页 */
  setPagination: (next: PaginationState) => void
  /** 重置为初始分页状态 */
  resetPagination: () => void
  /** 清空所有行选中状态 */
  clearRowSelection: () => void
  /** 清空排序状态 */
  clearSorting: () => void
  /** 清空列过滤状态 */
  clearColumnFilters: () => void
  /** 清空全局过滤状态 */
  clearGlobalFilter: () => void
  /** 清空展开状态 */
  clearExpanded: () => void
  /** 清空行置顶状态 */
  clearRowPinning: () => void
  /** 清空分组状态 */
  clearGrouping: () => void
  /** 清空列宽状态 */
  clearColumnSizing: () => void
}

/** 服务端列表接口最终收到的参数 */
export type ServerTableApiParams<TParams extends object> = TParams &
  PageParams & {
    /** 服务端排序条件，使用项目排序协议而不是 TanStack 内部状态 */
    sorting?: TableSortRule[]
    /** 服务端列筛选状态 */
    columnFilters?: ColumnFiltersState
    /** 已应用的高级筛选表达式 */
    filter?: FilterGroup
  }

/** 服务端分页请求的运行上下文 */
export interface ServerTableFetchContext {
  /** 查询作废或被新请求替代时触发，用于中止仍在传输的请求 */
  signal: AbortSignal
}

/** 服务端列表接口函数 */
export type ServerTableFetchFn<TRow, TParams extends object> = (
  params: ServerTableApiParams<TParams>,
  context: ServerTableFetchContext,
) => Promise<PageResult<TRow>>

/** `useServerTableQuery` 的参数 */
export interface UseServerTableQueryOptions<TRow, TParams extends object> {
  /** Vue Query 的基础 `key`，用来区分不同列表请求 */
  queryKey: MaybeRefOrGetter<readonly unknown[]>
  /** 与初始化查询共用，授权变更时只清除受影响的列表 */
  meta?: QueryMeta
  /** 服务端分页接口函数 */
  fetchPage: ServerTableFetchFn<TRow, TParams>
  /** 页面正在编辑的搜索条件；查询只读取已应用的副本 */
  searchParams: Ref<TParams>
  /** 分页状态 ref，通常传 core.pagination */
  pagination: Ref<PaginationState>
  /** 排序状态 ref，通常传 core.sorting */
  sorting?: Ref<SortingState>
  /** 列过滤状态 ref，通常传 core.columnFilters */
  columnFilters?: Ref<ColumnFiltersState>
  /** 默认 `client`；`server` 把排序带进分页请求，`off` 关掉所有列排序 */
  sortingMode?: DataTableServerMode
  /** 默认 `client`；只管列筛选：`server` 把列筛选带进分页请求，`off` 关掉所有列筛选；不影响全局搜索 */
  filteringMode?: DataTableServerMode
  /** 已应用的高级筛选表达式 */
  filter?: Ref<FilterGroup | undefined>
  /** 需要合并进分页请求体的查询参数 */
  queryParams?: Ref<Record<string, unknown>>
  /** 查询总开关；为 false 时，自动查询和手动查询都不发请求 */
  enabled?: MaybeRefOrGetter<boolean>
}

/** `useServerTableQuery` 的返回值 */
export interface UseServerTableQueryReturn<TRow, TParams extends object> {
  /** 当前页数据 */
  data: Ref<TRow[]>
  /** 当前查询有实际结果，含成功返回的空页，不含切换查询键时的占位数据 */
  hasResult: Ref<boolean>
  /** 服务端总条数 */
  total: Ref<number>
  /** 服务端总页数 */
  totalPages: Ref<number | undefined>
  /** 是否正在请求 */
  loading: Ref<boolean>
  /** 是否首次加载中 */
  firstLoading: Ref<boolean>
  /** 查询错误对象 */
  error: Ref<unknown>
  /**
   * 只读快照：当前已应用的完整列表请求参数（含搜索、高级筛选、排序、分页）
   * 导出等场景应复用此结果，不要另写一套筛选组装
   */
  getAppliedRequestParams: () => ServerTableApiParams<TParams>
  /** 合并更新搜索参数，并回到第一页 */
  updateSearchParams: (patch: Partial<TParams>) => void
  /** 用给定值完整替换搜索条件，并回到第一页 */
  resetSearchParams: (params: TParams) => void
  /** 启用条件满足时重新请求当前 query；尚未开始查询时，也可用此方法发起首次查询 */
  refetch: () => Promise<void>
}

/** 右键“填入筛选”；不存在时不显示菜单项 */
export interface DataTableCellFilter {
  /** 当前是否可填入；高级筛选模式为 false */
  enabled: () => boolean
  /** 把单元格原始值写入搜索草稿；对应不上时返回 false */
  fill: (columnId: string, value: unknown) => boolean
}

declare module '@tanstack/vue-table' {
  // eslint-disable-next-line unused-imports/no-unused-vars -- 模块扩充必须与原接口的泛型参数一致，未用到的参数也要保留
  interface ColumnMeta<in out TFeatures extends TableFeatures, in out TData extends RowData, TValue extends CellData = CellData> {
    /** 列设置弹层展示名 */
    label?: string
    /** 系统列类型，用于选择尺寸、显隐、拖拽和固定列策略 */
    kind?: 'selection' | 'index' | 'drag' | 'actions'
    /** 列水平对齐方式，同时作用于表头、单元格和页脚，默认居中 */
    align?: DataTableAlign
    /** 表头可以单独设置对齐方式；不传时使用 `align` */
    headerAlign?: DataTableAlign
    /** 是否截断单元格内容并用 Tooltip 展示全文，默认关闭 */
    ellipsis?: boolean
    /** 列过滤控件的展示方式 */
    filterVariant?: DataTableFilterVariant
    /** 单选或多选筛选器的可选项 */
    filterOptions?: DataTableFilterOption[]
    /** 列过滤占位文案 */
    filterPlaceholder?: string
    /** footer: true 时使用的聚合方式 */
    aggregationFn?: DataTableAggregationFn
    /** 页脚文案；传 `true` 时使用 `aggregationFn` 自动统计 */
    footer?: boolean | string | ((rows: TData[]) => unknown)
    /** 单元格附加 class，仅接受 Tailwind class */
    cellClass?: HTMLAttributes['class']
  }

  // eslint-disable-next-line unused-imports/no-unused-vars -- 模块扩充必须与原接口的泛型参数一致，未用到的参数也要保留
  interface TableMeta<in out TFeatures extends TableFeatures, in out TData extends RowData> {
    /** 右键“填入筛选”；不存在时不显示菜单项 */
    cellFilter?: DataTableCellFilter
    /** 服务端列表共用查询状态和重试入口，本地表格不提供 */
    serverQuery?: () => { failed: boolean, hasResult: boolean, retry: () => Promise<void> }
  }
}

/** 数据行的单元格插槽，表格、表体、数据行逐层转发时参数类型不变 */
export type DataTableRowSlots<TRow extends RowData> = {
  /** 按列 ID 覆盖单元格 */
  [K in `cell-${string}`]?: (props: {
    /** 当前行的原始业务数据 */
    row: TRow
    /** 当前行在原始数据中的下标 */
    rowIndex: number
    /** 当前单元格的原始值 */
    value: unknown
    /** 当前单元格实例 */
    cell: DataTableCellInstance<TRow>
  }) => unknown
}

/** 表体与外层表格共用的插槽：数据行插槽之外，还有空态和详情展开 */
export type DataTableBodySlots<TRow extends RowData> = DataTableRowSlots<TRow> & {
  /** 无数据时的内容 */
  'empty'?: () => unknown
  /** 右键行的附加菜单项，整张表共用一个菜单 */
  'context-menu'?: (props: { row: TRow }) => unknown
} & {
  /** 详情展开内容：`expanded-row` 整行通用，`expanded-<列 id>` 按列展开 */
  [K in `expanded-${string}`]?: (props: { row: TRow, rowIndex: number }) => unknown
}

/** `#action-<key>` 插槽接收的行内操作上下文 */
export interface DataTableRowActionSlotProps<TRow> {
  /** 当前行原始数据 */
  row: TRow
  /** 当前行操作配置 */
  action: DataTableRowAction<TRow>
  /** 操作名称，优先 `label`，无文字时取 `tip` */
  title: string | undefined
  /** 是否为破坏性危险操作 */
  destructive: boolean
  /** 当前行该操作是否禁用 */
  disabled: boolean
  /** 框架封装的按钮触发器组件，包含图标、标题与 Tooltip 锚点，可作为浮层组件的 `as-child` 子元素渲染 */
  trigger: Component
}

/** 行操作配置 */
export interface DataTableRowAction<TRow> {
  /** 操作唯一标识，也是 `#action-<key>` 行内自定义插槽的后缀 */
  key: string
  /** 操作展示文案 */
  label?: string
  /** 操作列悬停时显示，右键菜单缺少 `label` 时也用作标题 */
  tip?: string
  /** 操作图标组件 */
  icon?: Component
  /** 是否为破坏性危险操作；开启时行内按钮、下拉和右键菜单统一渲染危险色，调用方不再手写颜色 class */
  destructive?: boolean
  /** 操作项追加 class */
  class?: HTMLAttributes['class']
  /** 子操作 */
  children?: DataTableRowAction<TRow>[]
  /** 是否显示前置分隔线 */
  separator?: boolean
  /** 按行判断是否隐藏操作 */
  hidden?: (row: TRow) => boolean
  /** 按行禁用操作，返回原因文案时保留悬停提示，true 仅置灰，false 或空串表示可用 */
  disabled?: (row: TRow) => boolean | string
  /** 操作点击回调；行内按钮未接管 `#action-<key>` 插槽时调用它，折叠进更多菜单或右键菜单时也调用它 */
  onClick?: (row: TRow, event?: MouseEvent | Event) => void | Promise<void>
}
