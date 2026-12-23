import type { TableKey } from '@panova/framework/constants'
import type { RowData } from '@tanstack/vue-table'
import type { MaybeRefOrGetter } from 'vue'
import type { UseDataTableCoreOptions, UseDataTableCoreReturn } from './types'
import { useTableInitialize } from '@panova/framework/composables/table-filter'
import { useDataTablePersistence } from './composables/useDataTablePersistence'
import { useDataTableCore } from './useDataTableCore'

/** 本地数据表格参数，额外要求稳定的布局标识 */
export interface UseDataTableOptions<TRow extends RowData> extends UseDataTableCoreOptions<TRow> {
  /** 表格的稳定身份，用于保存列布局 */
  tableKey: TableKey
  /** 是否自动发起初始化并持久化列布局，默认为 true */
  persistLayout?: boolean
  /** 控制是否允许发起布局初始化请求，弹窗或按需面板应传打开状态 */
  enabled?: MaybeRefOrGetter<boolean>
}

/** 本地数据表格状态及布局操作 */
export interface UseDataTableReturn<TRow extends RowData> extends UseDataTableCoreReturn<TRow> {
  /** 清除已保存的列布局 */
  layout?: ReturnType<typeof useDataTablePersistence<TRow>>
}

/**
 * 创建本地数据表格，并按 tableKey 恢复、保存列布局
 * 服务端分页请使用 useServerDataTable；底层 composable 只供组件库内部组合
 *
 * @param options 表格核心配置与稳定的 tableKey
 * @returns 表格状态、操作方法和清除已保存布局的能力
 */
export function useDataTable<TRow extends RowData>(
  options: UseDataTableOptions<TRow>,
): UseDataTableReturn<TRow> {
  /** 本地表格统一的分页、排序和列状态 */
  const tableCore = useDataTableCore(options)

  /** 按稳定表格标识恢复并同步列布局 */
  const layout = options.persistLayout === false
    ? undefined
    : useDataTablePersistence({
        table: tableCore.table,
        tableKey: options.tableKey,
        initialization: useTableInitialize(options.tableKey, {
          enabled: options.enabled,
        }),
      })

  return {
    ...tableCore,
    layout,
  }
}
