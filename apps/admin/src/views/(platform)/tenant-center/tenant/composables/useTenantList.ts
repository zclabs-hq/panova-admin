import type { TenantResult } from '@panova/framework/service/api'
import { DEFAULT_PAGINATION, SEARCH_DEBOUNCE_MAX_WAIT_MS, SEARCH_DEBOUNCE_MS } from '@panova/framework/constants'
import { fetchTenantList } from '@panova/framework/service/api'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { watchDebounced } from '@vueuse/core'
import { computed, ref } from 'vue'

/** 搜索下拉最多显示 8 条；结果过多时要求输入更精确的名称或编码 */
const TENANT_PICKER_PAGE_SIZE = 8

/**
 * 同一个输入框按租户名称和编码查询
 * 输入停止后再发起请求，避免每个字符都调用接口
 *
 * @returns 关键字状态、搜索结果与刷新/重置方法
 */
export function useTenantList() {
  /** 租户选择器正在输入的关键词 */
  const keyword = ref('')

  // keyword 跟随输入框更新，searchKeyword 在停止输入后更新，接口仅使用后者
  const searchKeyword = ref('')

  watchDebounced(
    keyword,
    (value) => {
      searchKeyword.value = value.trim()
    },
    { debounce: SEARCH_DEBOUNCE_MS, maxWait: SEARCH_DEBOUNCE_MAX_WAIT_MS },
  )

  /** 已提交搜索词组成的租户查询键 */
  const queryKey = computed<readonly unknown[]>(() => [
    'platform',
    'tenant',
    'search',
    searchKeyword.value,
  ])

  /** 保留旧页占位的租户搜索请求 */
  const query = useQuery({
    queryKey,
    queryFn: () => {
      const value = searchKeyword.value

      return fetchTenantList({
        pageNo: DEFAULT_PAGINATION.PAGE_NO,
        pageSize: TENANT_PICKER_PAGE_SIZE,
        name: value.length > 0
          ? value
          : undefined,
        code: value.length > 0
          ? value
          : undefined,
      })
    },
    placeholderData: keepPreviousData,
  })

  /** 当前搜索返回的租户候选 */
  const tenants = computed<TenantResult[]>(() => query.data.value?.data ?? [])

  /** 服务端匹配的租户总数 */
  const total = computed(() => query.data.value?.total ?? 0)

  /** 候选数量之外是否还有搜索结果 */
  const hasMore = computed(() => total.value > tenants.value.length)

  /** 手动刷新租户选择器的搜索结果 */
  async function refresh() {
    await query.refetch()
  }

  /**
   * 更新租户选择器的输入关键词
   * @param value 租户选择器输入的新关键词
   */
  function updateKeyword(value: string) {
    keyword.value = value
  }

  /** 清空租户选择器关键词及已提交的搜索词 */
  function resetKeyword() {
    keyword.value = ''
    searchKeyword.value = ''
  }

  return {
    keyword,
    searchKeyword,
    tenants,
    total,
    hasMore,
    pageSize: TENANT_PICKER_PAGE_SIZE,
    loading: query.isFetching,
    refresh,
    updateKeyword,
    resetKeyword,
  }
}
