import type { InjectionKey } from 'vue'
import type { TableFilterContext } from '../types'
import { inject, provide } from 'vue'

/** 表格筛选上下文的注入键 */
const TABLE_FILTER_CONTEXT_KEY: InjectionKey<TableFilterContext> = Symbol('table-filter-context')

/**
 * 页面筛选和筛选工具栏把上下文交给内部组件，子组件不再逐层声明 ctx
 * 上下文由 useTableFilter 在页面创建一次，组件存续期间不会替换
 * @param ctx 当前表格的筛选上下文
 */
export function provideTableFilterContext(ctx: TableFilterContext) {
  provide(TABLE_FILTER_CONTEXT_KEY, ctx)
}

/** 读取上层 DataTableFilter 或 TableFilterToolbar 提供的筛选上下文 */
export function injectTableFilterContext(): TableFilterContext {
  const ctx = inject(TABLE_FILTER_CONTEXT_KEY)

  if (ctx == null) {
    throw new Error('injectTableFilterContext must be used inside DataTableFilter or TableFilterToolbar')
  }
  return ctx
}
