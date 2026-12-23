import type { PageResult, PageState } from '@panova/framework/service/types'
import type { ComputedRef, Ref, WatchSource } from 'vue'
import { DEFAULT_PAGINATION } from '@panova/framework/constants'
import { computed, ref, watch } from 'vue'

/**
 * vue-query 服务端分页的页码状态：页码和每页条数交给查询拼参数，筛选条件变化或改每页条数后回到第一页
 * 这里不负责请求，查询和缓存仍由调用方的 useQuery 管理
 *
 * @param resetOn 变化后回到第一页的筛选条件
 * @returns 页码、每页条数、分页器状态和翻页操作
 */
export function useQueryPagination(resetOn: WatchSource[] = []) {
  /** 当前页码 */
  const pageNo = ref<number>(DEFAULT_PAGINATION.PAGE_NO)

  /** 每页条数 */
  const pageSize = ref<number>(DEFAULT_PAGINATION.PAGE_SIZE)

  /** 回到第一页 */
  function reset() {
    pageNo.value = DEFAULT_PAGINATION.PAGE_NO
  }

  // 换筛选条件后回到第一页
  if (resetOn.length > 0) {
    watch(resetOn, reset)
  }

  /**
   * 翻页
   *
   * @param value 目标页码
   */
  function handlePageChange(value: number) {
    pageNo.value = value
  }

  /**
   * 修改每页条数并回到第一页
   *
   * @param value 每页条数
   */
  function handlePageSizeChange(value: number) {
    pageSize.value = value
    reset()
  }

  /**
   * 分页器使用的分页状态；查询返回前沿用当前页码和每页条数
   *
   * @param result 查询返回的分页结果
   * @returns 分页状态
   */
  function stateOf(result: Ref<PageResult | undefined>): ComputedRef<PageState> {
    return computed(() => ({
      pageNo: result.value?.pageNo ?? pageNo.value,
      pageSize: result.value?.pageSize ?? pageSize.value,
      total: result.value?.total ?? 0,
      totalPages: result.value?.totalPages ?? 0,
    }))
  }

  return {
    pageNo,
    pageSize,
    reset,
    handlePageChange,
    handlePageSizeChange,
    stateOf,
  }
}
