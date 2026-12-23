import type { I18nFn } from '@panova/framework/locales'
import type { RowData } from '@tanstack/vue-table'
import type { DataTableAlign, DataTableCellContext, DataTableColumn, DataTableColumnInstance } from '../types'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { h } from 'vue'

/** 表格系统列类型；系统列统一禁止显隐和排序 */
const SYSTEM_COLUMN_KINDS = new Set([
  'selection',
  'index',
  'drag',
  'actions',
])

/** 移动端操作列的宽度上限 */
const MOBILE_ACTIONS_COLUMN_SIZE = 88

/** 创建时间列配置 */
interface CreatedAtColumnOptions {
  /** 列宽 */
  size?: number
  /** 是否允许排序 */
  enableSorting?: boolean
}

/** 操作列配置 */
interface ActionsColumnOptions {
  /** 列宽 */
  size?: number
  /** 操作按钮需要保留的最小列宽 */
  minSize?: number
  /** 内容对齐方式 */
  align?: DataTableAlign
}

/** 带创建时间字段的表格行 */
type CreatedAtRow = RowData & {
  /** 创建时间 */
  createdAt?: Nullable<string>
}

/**
 * 按内置列类型识别系统列
 * @param column 待识别的列定义
 */
export function isSystemColumnDefinition<TRow extends RowData>(
  column: Pick<DataTableColumn<TRow>, 'meta'>,
) {
  const kind = column.meta?.kind

  return kind != null && SYSTEM_COLUMN_KINDS.has(kind)
}

/**
 * 禁止系统列隐藏和排序，业务列保持原定义
 * @param columns 需要规范化的列定义
 */
export function normalizeSystemColumns<TRow extends RowData>(columns: DataTableColumn<TRow>[]) {
  return columns.map(column => isSystemColumnDefinition(column)
    ? { ...column, enableHiding: false, enableSorting: false }
    : column,
  )
}

/**
 * 判断列实例是否属于表格内置系统列
 * @param column 待判断的列实例
 */
export function isSystemColumn<TRow extends RowData>(column: DataTableColumnInstance<TRow>) {
  return isSystemColumnDefinition(column.columnDef)
}

/**
 * 判断列实例是否为操作列
 * @param column 待判断的列实例
 */
export function isActionsColumn<TRow extends RowData>(column: DataTableColumnInstance<TRow>) {
  return column.columnDef.meta?.kind === 'actions'
}

/**
 * 判断列实例是否属于可配置的业务列
 * @param column 待判断的列实例
 */
export function isBusinessColumn<TRow extends RowData>(column: DataTableColumnInstance<TRow>) {
  return !isSystemColumn(column)
}

/**
 * 显式 ID 优先；字段列沿用 TanStack 的访问器标识规则
 * @param column 尚未创建实例的列定义
 */
export function getColumnDefinitionId<TRow extends RowData>(column: DataTableColumn<TRow>): string | undefined {
  if (column.id != null)
    return column.id
  if ('accessorKey' in column && column.accessorKey != null)
    return String(column.accessorKey).replaceAll('.', '_')
  return undefined
}

/**
 * 按元数据、字符串表头和列标识的顺序解析展示名
 * @param column 要读取展示名的列实例
 */
export function getColumnLabel<TRow extends RowData>(column: DataTableColumnInstance<TRow>) {
  const label = column.columnDef.meta?.label

  if (label) {
    return label
  }

  return typeof column.columnDef.header === 'string'
    ? column.columnDef.header
    : column.id
}

/**
 * 创建通用操作列，允许页面调整列宽和对齐方式
 * @param t 当前语言的翻译函数
 * @param options 操作列的宽度和对齐选项
 */
export function actionsColumn<TRow extends RowData>(
  t: I18nFn,
  options: ActionsColumnOptions = {},
): DataTableColumn<TRow> {
  return {
    id: 'actions',
    header: t('common.actions'),
    ...(options.size != null
      ? { size: options.size }
      : {}),
    ...(options.minSize != null
      ? { minSize: options.minSize }
      : {}),
    meta: {
      kind: 'actions',
      ...(options.align != null
        ? { align: options.align }
        : {}),
    },
  }
}

/**
 * 移动端把操作列宽度压到上限以内，只改列定义，不影响用户调整后保存的列宽
 * @param columns 表格的列定义
 */
export function limitMobileActionsWidth<TRow extends RowData>(
  columns: DataTableColumn<TRow>[],
): DataTableColumn<TRow>[] {
  return columns.map((column) => {
    if (column.meta?.kind !== 'actions') {
      return column
    }
    return {
      ...column,
      size: Math.min(column.size ?? MOBILE_ACTIONS_COLUMN_SIZE, MOBILE_ACTIONS_COLUMN_SIZE),
    }
  })
}

/**
 * 创建统一格式的创建时间列，并按需开放排序
 * @param t 当前语言的翻译函数
 * @param options 创建时间列的宽度和排序选项
 */
export function createdAtColumn<TRow extends CreatedAtRow>(
  t: I18nFn,
  options: CreatedAtColumnOptions = {},
): DataTableColumn<TRow> {
  return {
    accessorKey: 'createdAt',
    header: t('common.createdAt'),
    meta: { ellipsis: true },
    enableSorting: options.enableSorting,
    ...(options.size != null
      ? { size: options.size }
      : {}),
    cell: ({ row }: DataTableCellContext<TRow>) =>
      h('span', { class: 'text-description-muted whitespace-nowrap' }, formatDisplayDateTime(row.original.createdAt)),
  }
}
