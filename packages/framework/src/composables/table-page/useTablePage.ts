import type {
  RowData,
  TableFilterCapability,
  UseServerDataTableOptions,
} from '@panova/framework/components/data-table'
import type { CommonStatus } from '@panova/framework/enums'
import type { DeleteAction } from './useDeleteAction'
import type {
  FormDialogAction,
  FormOverlayCarrier,
  FormSheetAction,
} from './useFormAction'
import type { StatusAction } from './useStatusAction'
import { useServerDataTable } from '@panova/framework/components/data-table'
import { useTableFilter } from '@panova/framework/composables/table-filter'
import { useDeleteAction } from './useDeleteAction'
import { useFormAction } from './useFormAction'
import { useStatusAction } from './useStatusAction'

// 将服务端分页列表、新增编辑表单、删除确认与启停确认按需装配在一起
// 页面只需要按模块传入表格、表单、删除和状态配置

/** 列表表格配置，沿用 `useServerDataTable` 的参数名并接入列表页筛选能力 */
type TableSetup<TRow extends RowData, TSearch extends object> = Pick<
  UseServerDataTableOptions<TRow, TSearch>,
  'tableKey' | 'queryKey' | 'fetchPage' | 'columns' | 'defaultSearchParams' | 'initialSearchParams' | 'rowId' | 'showIndex' | 'getSubRows' | 'getRowCanExpand' | 'enableRowSelection' | 'enabled' | 'immediate' | 'sortingMode' | 'filteringMode' | 'persistLayout' | 'initialization'
> & {
  /**
   * 列表页筛选模式，`custom` 由页面 `#filter` 插槽自定义字段，
   * `basic` 与 `advanced` 接入通用筛选能力，省略时按 `custom` 处理
   */
  tableFilter?: TableFilterCapability
}

/** 带稳定主键的表格行 */
type IdentifiedRow = RowData & {
  /** 行主键 */
  id: string
}

/** 带通用启用状态的表格行 */
interface StatusAwareRow {
  /** 当前启停状态 */
  status: CommonStatus
}

/** 新增和编辑表单的配置，保存并刷新表格后可执行附加回调 */
export interface TablePageFormSetup<TRow, TForm, TExtras = void> {
  /** 表单载体：`sheet` 为侧边抽屉（默认），`dialog` 为居中弹窗 */
  carrier?: FormOverlayCarrier
  /** 新增接口，`extras` 用于传入表单外的附带参数 */
  create: (value: TForm, extras: TExtras) => Promise<unknown>
  /** 更新接口，原始行保留 `id`、`version` 等字段 */
  update: (row: TRow, value: TForm, extras: TExtras) => Promise<unknown>
  /** 保存并刷新表格后执行 */
  onSuccess?: () => Promise<void> | void
}

type TablePageFormDialogSetup<TRow, TForm, TExtras> = TablePageFormSetup<TRow, TForm, TExtras> & {
  carrier: 'dialog'
}

type TablePageFormSheetSetup<TRow, TForm, TExtras> = TablePageFormSetup<TRow, TForm, TExtras> & {
  carrier?: 'sheet'
}

/** 删除动作的配置，删除并清空勾选、刷新表格后可执行附加回调 */
export interface TablePageRemoveSetup<TRow extends IdentifiedRow> {
  /** 删除接口，单条与批量删除均传入主键数组，第二个参数为对应行数据 */
  api: (ids: string[], rows: TRow[]) => Promise<unknown>
  /** 单条删除确认文案 */
  message?: (row: Nullable<TRow>) => string
  /** 批量删除确认文案 */
  selectedMessage?: (count: number) => string
  /** 单条删除前检查，返回 `false` 时中止删除 */
  beforeDelete?: (row: TRow) => Promise<boolean | void> | boolean | void
  /** 批量删除前检查，返回 `false` 时中止整批删除 */
  beforeDeleteSelected?: (ids: string[]) => Promise<boolean | void> | boolean | void
  /** 删除并刷新表格后执行 */
  onSuccess?: (context: { row?: TRow, ids: string[] }) => Promise<void> | void
}

/** 启停状态动作的配置，变更并刷新表格后可执行附加回调 */
export interface TablePageStatusSetup<TRow> {
  /** 状态更新接口，`newStatus` 为目标状态 */
  api: (row: TRow, newStatus: CommonStatus) => Promise<unknown>
  /** 读取行展示名，用于生成确认提示 */
  name: (row: TRow) => string
  /** 状态更新并刷新表格后执行 */
  onSuccess?: () => Promise<void> | void
}

/** 列表页配置：按页面实际具备的增删改及状态能力按需传入 */
export interface TablePageOptions<
  TRow extends IdentifiedRow,
  TForm = never,
  TSearch extends object = Record<string, never>,
  TExtras = void,
> {
  /** 表格与分页查询配置 */
  table: TableSetup<TRow, TSearch>
  /** 新增和编辑表单配置，不传时不创建 `form` */
  form?: TablePageFormSetup<TRow, TForm, TExtras>
  /** 单删和批删配置，不传时不创建 `remove` */
  remove?: TablePageRemoveSetup<TRow>
  /** 启停状态配置，不传时不创建 `status` */
  status?: TablePageStatusSetup<TRow>
}

type TableCtx<TRow extends RowData, TSearch extends object> = ReturnType<typeof useServerDataTable<TRow, TSearch>>

/** 列表页返回对象的基础部分 */
interface TablePageCore<TRow extends IdentifiedRow, TSearch extends object> {
  /** 服务端分页表格状态与勾选计算属性 */
  table: TableCtx<TRow, TSearch>
}

/** 列表页返回的表格与各按需动作集合 */
export interface TablePage<
  TRow extends IdentifiedRow,
  TForm = never,
  TSearch extends object = Record<string, never>,
  TExtras = void,
> extends TablePageCore<TRow, TSearch> {
  /** 新增和编辑表单动作（传入 `form` 配置时存在） */
  form?: FormSheetAction<TRow, TForm, TExtras> | FormDialogAction<TRow, TForm, TExtras>
  /** 单删和批删动作（传入 `remove` 配置时存在） */
  remove?: DeleteAction<TRow>
  /** 启停切换动作（传入 `status` 配置时存在） */
  status?: StatusAction<TRow & StatusAwareRow>
}

/**
 * 装配服务端表格页及其按需使用的新增编辑表单、删除确认与启停确认能力
 * @param options 表格查询与各按需能力块的配置
 * @returns 包含 `table` 以及对应传入能力块的页面上下文
 */
export function useTablePage<
  TRow extends IdentifiedRow,
  TForm = never,
  TSearch extends object = Record<string, never>,
  TExtras = void,
>(
  options: TablePageOptions<TRow, TForm, TSearch, TExtras> & {
    form: TablePageFormDialogSetup<TRow, TForm, TExtras>
    remove: TablePageRemoveSetup<TRow>
    status: TablePageStatusSetup<TRow>
  },
): TablePageCore<TRow, TSearch> & {
  form: FormDialogAction<TRow, TForm, TExtras>
  remove: DeleteAction<TRow>
  status: StatusAction<TRow & StatusAwareRow>
}
export function useTablePage<
  TRow extends IdentifiedRow,
  TForm = never,
  TSearch extends object = Record<string, never>,
  TExtras = void,
>(
  options: TablePageOptions<TRow, TForm, TSearch, TExtras> & {
    form: TablePageFormDialogSetup<TRow, TForm, TExtras>
    remove: TablePageRemoveSetup<TRow>
    status?: undefined
  },
): TablePageCore<TRow, TSearch> & {
  form: FormDialogAction<TRow, TForm, TExtras>
  remove: DeleteAction<TRow>
  status?: undefined
}
export function useTablePage<
  TRow extends IdentifiedRow,
  TForm = never,
  TSearch extends object = Record<string, never>,
  TExtras = void,
>(
  options: TablePageOptions<TRow, TForm, TSearch, TExtras> & {
    form: TablePageFormDialogSetup<TRow, TForm, TExtras>
    remove?: undefined
    status: TablePageStatusSetup<TRow>
  },
): TablePageCore<TRow, TSearch> & {
  form: FormDialogAction<TRow, TForm, TExtras>
  remove?: undefined
  status: StatusAction<TRow & StatusAwareRow>
}
export function useTablePage<
  TRow extends IdentifiedRow,
  TForm = never,
  TSearch extends object = Record<string, never>,
  TExtras = void,
>(
  options: TablePageOptions<TRow, TForm, TSearch, TExtras> & {
    form: TablePageFormDialogSetup<TRow, TForm, TExtras>
    remove?: undefined
    status?: undefined
  },
): TablePageCore<TRow, TSearch> & {
  form: FormDialogAction<TRow, TForm, TExtras>
  remove?: undefined
  status?: undefined
}
export function useTablePage<
  TRow extends IdentifiedRow,
  TForm = never,
  TSearch extends object = Record<string, never>,
  TExtras = void,
>(
  options: TablePageOptions<TRow, TForm, TSearch, TExtras> & {
    form: TablePageFormSheetSetup<TRow, TForm, TExtras>
    remove: TablePageRemoveSetup<TRow>
    status: TablePageStatusSetup<TRow>
  },
): TablePageCore<TRow, TSearch> & {
  form: FormSheetAction<TRow, TForm, TExtras>
  remove: DeleteAction<TRow>
  status: StatusAction<TRow & StatusAwareRow>
}
export function useTablePage<
  TRow extends IdentifiedRow,
  TForm = never,
  TSearch extends object = Record<string, never>,
  TExtras = void,
>(
  options: TablePageOptions<TRow, TForm, TSearch, TExtras> & {
    form: TablePageFormSheetSetup<TRow, TForm, TExtras>
    remove: TablePageRemoveSetup<TRow>
    status?: undefined
  },
): TablePageCore<TRow, TSearch> & {
  form: FormSheetAction<TRow, TForm, TExtras>
  remove: DeleteAction<TRow>
  status?: undefined
}
export function useTablePage<
  TRow extends IdentifiedRow,
  TForm = never,
  TSearch extends object = Record<string, never>,
  TExtras = void,
>(
  options: TablePageOptions<TRow, TForm, TSearch, TExtras> & {
    form: TablePageFormSheetSetup<TRow, TForm, TExtras>
    remove?: undefined
    status: TablePageStatusSetup<TRow>
  },
): TablePageCore<TRow, TSearch> & {
  form: FormSheetAction<TRow, TForm, TExtras>
  remove?: undefined
  status: StatusAction<TRow & StatusAwareRow>
}
export function useTablePage<
  TRow extends IdentifiedRow,
  TForm = never,
  TSearch extends object = Record<string, never>,
  TExtras = void,
>(
  options: TablePageOptions<TRow, TForm, TSearch, TExtras> & {
    form: TablePageFormSheetSetup<TRow, TForm, TExtras>
    remove?: undefined
    status?: undefined
  },
): TablePageCore<TRow, TSearch> & {
  form: FormSheetAction<TRow, TForm, TExtras>
  remove?: undefined
  status?: undefined
}
export function useTablePage<
  TRow extends IdentifiedRow,
  TForm = never,
  TSearch extends object = Record<string, never>,
  TExtras = void,
>(
  options: TablePageOptions<TRow, TForm, TSearch, TExtras> & {
    form?: undefined
    remove: TablePageRemoveSetup<TRow>
    status: TablePageStatusSetup<TRow>
  },
): TablePageCore<TRow, TSearch> & {
  form?: undefined
  remove: DeleteAction<TRow>
  status: StatusAction<TRow & StatusAwareRow>
}
export function useTablePage<
  TRow extends IdentifiedRow,
  TForm = never,
  TSearch extends object = Record<string, never>,
  TExtras = void,
>(
  options: TablePageOptions<TRow, TForm, TSearch, TExtras> & {
    form?: undefined
    remove: TablePageRemoveSetup<TRow>
    status?: undefined
  },
): TablePageCore<TRow, TSearch> & {
  form?: undefined
  remove: DeleteAction<TRow>
  status?: undefined
}
export function useTablePage<
  TRow extends IdentifiedRow,
  TForm = never,
  TSearch extends object = Record<string, never>,
  TExtras = void,
>(
  options: TablePageOptions<TRow, TForm, TSearch, TExtras> & {
    form?: undefined
    remove?: undefined
    status: TablePageStatusSetup<TRow>
  },
): TablePageCore<TRow, TSearch> & {
  form?: undefined
  remove?: undefined
  status: StatusAction<TRow & StatusAwareRow>
}
export function useTablePage<
  TRow extends IdentifiedRow,
  TForm = never,
  TSearch extends object = Record<string, never>,
  TExtras = void,
>(
  options: TablePageOptions<TRow, TForm, TSearch, TExtras>,
): TablePage<TRow, TForm, TSearch, TExtras>
export function useTablePage<
  TRow extends IdentifiedRow,
  TForm = never,
  TSearch extends object = Record<string, never>,
  TExtras = void,
>(options: TablePageOptions<TRow, TForm, TSearch, TExtras>): TablePage<TRow, TForm, TSearch, TExtras> {
  const tableFilterCapability = options.table.tableFilter

  /** 服务端分页、筛选与排序表格 */
  const table = useServerDataTable<TRow, TSearch>({
    tableKey: options.table.tableKey,
    queryKey: options.table.queryKey,
    fetchPage: options.table.fetchPage,
    defaultSearchParams: options.table.defaultSearchParams,
    initialSearchParams: options.table.initialSearchParams,
    columns: options.table.columns,
    rowId: options.table.rowId ?? ((row: TRow) => row.id),
    showIndex: options.table.showIndex,
    getSubRows: options.table.getSubRows,
    getRowCanExpand: options.table.getRowCanExpand,
    enableRowSelection: options.table.enableRowSelection,
    enabled: options.table.enabled,
    immediate: options.table.immediate,
    sortingMode: options.table.sortingMode,
    filteringMode: options.table.filteringMode,
    persistLayout: options.table.persistLayout,
    initialization: options.table.initialization,
    tableFilter: tableFilterCapability === 'basic' || tableFilterCapability === 'advanced'
      ? setup => useTableFilter({ ...setup, capability: tableFilterCapability })
      : undefined,
  })

  const formSetup = options.form

  /** 新增与编辑表单流程 */
  const form = formSetup
    ? useFormAction<TRow, TForm, TExtras>({
        carrier: formSetup.carrier,
        create: formSetup.create,
        update: formSetup.update,
        onSuccess: async () => {
          await table.refresh()
          await formSetup.onSuccess?.()
        },
      })
    : undefined

  const removeSetup = options.remove

  /** 单条与批量删除流程 */
  const remove = removeSetup
    ? useDeleteAction<TRow>({
        api: removeSetup.api,
        message: removeSetup.message,
        selectedMessage: removeSetup.selectedMessage,
        beforeDelete: removeSetup.beforeDelete,
        beforeDeleteSelected: removeSetup.beforeDeleteSelected,
        // 批量删除直接从表格勾选状态读取当前主键列表及行数据
        selectedIds: () => table.selectedIds.value,
        selectedRows: () => table.selectedRows.value,
        onSuccess: async (context) => {
          table.clearRowSelection()
          await table.refresh()
          await removeSetup.onSuccess?.(context)
        },
      })
    : undefined

  const statusSetup = options.status

  /** 启停状态切换流程 */
  const status = statusSetup
    ? useStatusAction<TRow & StatusAwareRow>({
        api: statusSetup.api,
        name: statusSetup.name,
        onSuccess: async () => {
          await table.refresh()
          await statusSetup.onSuccess?.()
        },
      })
    : undefined

  return { table, form, remove, status }
}
