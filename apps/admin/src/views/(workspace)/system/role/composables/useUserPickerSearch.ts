import type { SysUserRow } from '@panova/framework/service/api'
import type { UserSearchField } from '@/views/(shared)/system/user'
import { useQueryPagination } from '@panova/framework/composables/useQueryPagination'
import { DEFAULT_PAGINATION } from '@panova/framework/constants'
import { COMMON_STATUS } from '@panova/framework/enums'
import { fetchUserPage } from '@panova/framework/service/api'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed, ref, watch } from 'vue'
import { toUserFieldQuery } from '@/views/(shared)/system/user'

interface Options {
  open: () => boolean
}

/**
 * 弹层内分页挑选用户：按单个字段搜索，只列出启用的用户
 *
 * @param options 用户选择弹层需要的外部状态
 * @param options.open 用来读取弹窗是否打开的函数
 * 每次打开都清空搜索条件并重新查询第一页
 * @returns 分页用户列表、搜索状态与翻页方法
 */
export function useUserPickerSearch({ open }: Options) {
  /** 候选用户的搜索字段，打开弹层时重置为账号 */
  const searchField = ref<UserSearchField>('account')

  /** 候选用户的搜索词，关闭弹层后清空 */
  const searchValue = ref('')

  /** 点击搜索时提交的条件，输入过程中不查询 */
  const applied = ref<{ field: UserSearchField, value: string }>({ field: 'account', value: '' })

  /** 候选列表的页码和每页条数 */
  const paging = useQueryPagination()

  // 每次打开弹窗都清空搜索条件并回到第一页，查询启用后按新条件重新读取
  // 这个监听要先于 useQuery 注册，避免查询启用时先按上次的条件请求一次
  watch(open, (visible) => {
    if (!visible) {
      return
    }
    searchField.value = 'account'
    searchValue.value = ''
    applied.value = { field: 'account', value: '' }
    paging.reset()
  })

  // 挑选场景只展示启用用户，避免把停用账号绑进角色；弹窗关闭后停用查询
  const query = useQuery({
    queryKey: computed(() => [
      'role-user-picker',
      applied.value.field,
      applied.value.value,
      paging.pageNo.value,
      paging.pageSize.value,
    ]),
    queryFn: ({ signal }) => fetchUserPage({
      pageNo: paging.pageNo.value,
      pageSize: paging.pageSize.value,
      ...toUserFieldQuery(applied.value.field, applied.value.value),
      status: `${COMMON_STATUS.ENABLED}`,
      memberStatus: `${COMMON_STATUS.ENABLED}`,
    }, { signal }),
    enabled: computed(open),
    placeholderData: keepPreviousData,
    staleTime: 0,
  })

  /** 分页状态，查询返回前沿用当前页码 */
  const pageState = paging.stateOf(query.data)

  /** 总页数至少为 1，空列表时页码显示为 1 / 1 */
  const totalPages = computed(() => Math.max(1, pageState.value.totalPages))

  /** 提交当前搜索条件并回到第一页 */
  function search() {
    // 条件和页码都没变时查询键不变，需要手动重新查询
    const unchanged = paging.pageNo.value === DEFAULT_PAGINATION.PAGE_NO
      && applied.value.field === searchField.value
      && applied.value.value === searchValue.value

    applied.value = { field: searchField.value, value: searchValue.value }
    paging.reset()
    if (unchanged) {
      void query.refetch()
    }
  }

  /** 返回上一页；已在首页则不动作 */
  function prevPage() {
    if (paging.pageNo.value <= 1) {
      return
    }
    paging.handlePageChange(paging.pageNo.value - 1)
  }

  /** 前往下一页；已在末页则不动作 */
  function nextPage() {
    if (paging.pageNo.value >= totalPages.value) {
      return
    }
    paging.handlePageChange(paging.pageNo.value + 1)
  }

  return {
    users: computed<SysUserRow[]>(() => query.data.value?.data ?? []),
    total: computed(() => pageState.value.total),
    pageNo: paging.pageNo,
    totalPages,
    searchField,
    searchValue,
    querying: query.isFetching,
    search,
    prevPage,
    nextPage,
  }
}
