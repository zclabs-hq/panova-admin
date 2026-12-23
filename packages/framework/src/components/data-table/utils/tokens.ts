import type { InjectionKey, Ref } from 'vue'

/** 供表格子组件读取最大化状态的注入标识 */
export interface DataTableMaximizeContext {
  /** 当前是否处于最大化展示 */
  isMaximized: Ref<boolean>
  /** 切换最大化状态 */
  toggleMaximized: () => void
}

/** DataTableRoot 提供，分页栏读取最大化状态 */
export const DATA_TABLE_MAXIMIZE_KEY: InjectionKey<DataTableMaximizeContext> = Symbol('data-table-maximize')

/** DataTableRoot 提供批量操作条的挂载选择器，批量条显示在表格内容区底部，不盖住分页 */
export const DATA_TABLE_BULK_ANCHOR_KEY: InjectionKey<string> = Symbol('data-table-bulk-anchor')
