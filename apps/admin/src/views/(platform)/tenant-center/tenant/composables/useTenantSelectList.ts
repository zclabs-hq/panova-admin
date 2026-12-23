import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { TenantResult, TenantSearchParams, TenantStatusSearchValue } from '@panova/framework/service/api'
import type { MaybeRefOrGetter } from 'vue'
import { useServerDataTable } from '@panova/framework/components/data-table'
import { TABLE_KEY } from '@panova/framework/constants'
import { fetchTenantList } from '@panova/framework/service/api'
import { ref } from 'vue'

interface UseTenantSelectListOptions {
  /** 租户列表的列定义 */
  columns: MaybeRefOrGetter<DataTableColumn<TenantResult>[]>
}

/**
 * 租户列表：全宽分页表格，按状态分段和名称/编码关键字筛选
 * 选中状态由 useTenantPage 统一管理，这里只负责列表本身
 *
 * @param options 列定义
 * @returns 租户表格、搜索词、状态筛选及其操作方法
 */
export function useTenantSelectList(options: UseTenantSelectListOptions) {
  /** 搜索框正在输入的租户名称或编码 */
  const keyword = ref('')

  /** 状态分段当前值，空字符串表示全部 */
  const status = ref<TenantStatusSearchValue>('')

  /** 租户列表的服务端分页表格 */
  const table = useServerDataTable<TenantResult, TenantSearchParams>({
    tableKey: TABLE_KEY.PLATFORM_TENANT,
    fetchPage: fetchTenantList,
    defaultSearchParams: () => ({}),
    columns: options.columns,
    rowId: row => row.id,
    showIndex: false,
  })

  /** 名称与编码同词模糊匹配，关键字为空时不带过滤条件 */
  async function search() {
    const trimmed = keyword.value.trim()

    await table.updateSearchParams(trimmed
      ? { name: trimmed, code: trimmed }
      : { name: undefined, code: undefined })
  }

  /**
   * 切换状态分段并回到第一页
   *
   * @param value 新的状态筛选值
   */
  async function setStatus(value: TenantStatusSearchValue) {
    status.value = value
    await table.updateSearchParams({
      status: value === ''
        ? undefined
        : value,
    })
  }

  return {
    table,
    keyword,
    status,
    tenants: table.data,
    loading: table.loading,
    refresh: table.refresh,
    search,
    setStatus,
  }
}
