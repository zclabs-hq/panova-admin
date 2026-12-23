import type { InjectionKey, Ref } from 'vue'
import type { DataTableDensity } from '../types'
import { inject, provide } from 'vue'

/**
 * 详情展开需要的行接口
 *
 * 这里只保留切换详情所需的成员，避免依赖 TanStack 行实例的具体泛型
 */
export interface DataTableDetailRow {
  /** 行主键 */
  id: string
  /** 当前行是否处于展开态 */
  getIsExpanded: () => boolean
  /** 展开或收起当前行；不传参表示切换 */
  toggleExpanded: (expanded?: boolean) => void
}

/** DataTableTable 提供给表头、表体、数据行和页脚的表格级状态 */
export interface DataTableTableContext {
  /** 是否显示单元格边框 */
  bordered: Readonly<Ref<boolean>>
  /** 是否显示斑马纹 */
  striped: Readonly<Ref<boolean>>
  /** 表格密度 */
  size: Readonly<Ref<DataTableDensity>>
  /** 是否启用行右键菜单 */
  enableRowContextMenu: Readonly<Ref<boolean>>
  /** 右键菜单是否显示刷新项；页面传了 @refresh 才显示 */
  showRefresh: Readonly<Ref<boolean>>
  /** 键盘焦点所在行在 `getRowModel().rows` 中的下标，-1 表示没有焦点 */
  focusedRowIndex: Readonly<Ref<number>>
  /** 键盘焦点所在的业务列 ID */
  focusedColumnId: Readonly<Ref<string | undefined>>
  /** 右键菜单请求刷新数据 */
  refresh: () => void
  /** 判断该列是否有 `expanded-<列id>` 详情插槽 */
  hasDetailSlot: (columnId: string) => boolean
  /**
   * 返回当前行展开的详情列 id；未展开或使用通用详情时返回 undefined
   *
   * 行组件会结合自身展开状态判断箭头，这里只保存列 id，避免表格被程序化收起后出现过期状态
   */
  getActiveDetailColumn: (rowId: string) => string | undefined
  /** 切换该行的列详情；再次点击同列会收起，每行同时只展开一个详情 */
  toggleExpandedRow: (row: DataTableDetailRow, columnId: string) => void
}

/** DataTableTable 提供的表格级状态 */
const DATA_TABLE_TABLE_KEY: InjectionKey<DataTableTableContext> = Symbol('data-table-table')

/**
 * 由 DataTableTable 提供表格级状态，子组件不再逐层接收同样的 props
 *
 * @param context 表格级状态与详情展开操作
 */
export function provideTableContext(context: DataTableTableContext) {
  provide(DATA_TABLE_TABLE_KEY, context)
}

/**
 * 读取 DataTableTable 提供的表格级状态
 *
 * @returns 表格级状态与详情展开操作
 */
export function injectTableContext(): DataTableTableContext {
  const context = inject(DATA_TABLE_TABLE_KEY, null)

  if (context == null) {
    throw new Error('[数据表格] 表头、表体、数据行和页脚只能放在 DataTableTable 内')
  }

  return context
}
