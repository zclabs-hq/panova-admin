import type { TenantInvitationResult } from '@panova/framework/service/api'
import { useConfirmAction } from '@panova/framework/composables/table-page'
import { useQueryPagination } from '@panova/framework/composables/useQueryPagination'
import { TENANT_INVITATION_STATUS } from '@panova/framework/enums'
import { fetchMyInvitationAccept, fetchMyInvitationPage, fetchMyInvitationPendingCount, fetchMyInvitationReject } from '@panova/framework/service/api'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

/** 收到的邀请列表与待处理计数使用同一查询键前缀，处理邀请后一起刷新 */
const PROFILE_INVITATION_QUERY_KEY: readonly string[] = ['profile', 'tenant-invitations']

/**
 * 按邀请状态和截止时间判断是否允许接受或拒绝
 *
 * @param row 当前邀请
 * @returns 邀请仍待处理且未到截止时间时返回 `true`
 */
function isActionable(row: TenantInvitationResult): boolean {
  return row.status === TENANT_INVITATION_STATUS.PENDING
    && (!row.expireAt || Date.parse(row.expireAt) > Date.now())
}

/**
 * 分页读取收到的邀请，并维护不受分页影响的待处理计数
 *
 * @param active 是否打开了「我的邀请」，仅在该分区打开时查询列表
 * @returns 邀请列表、分页与处理操作
 */
export function useProfileInvitations(active: Readonly<{ value: boolean }>) {
  const { t } = useI18n()

  const queryClient = useQueryClient()

  /** 收到的邀请列表分页状态 */
  const paging = useQueryPagination()

  /** 当前登录用户收到的邀请分页查询，仅在打开「我的邀请」时启用 */
  const query = useQuery({
    queryKey: computed(() => [
      ...PROFILE_INVITATION_QUERY_KEY,
      'page',
      paging.pageNo.value,
      paging.pageSize.value,
    ]),
    queryFn: ({ signal }) => fetchMyInvitationPage({
      pageNo: paging.pageNo.value,
      pageSize: paging.pageSize.value,
    }, { signal }),
    enabled: computed(() => active.value),
    placeholderData: keepPreviousData,
    staleTime: 0,
  })

  /** 未过期待处理邀请总数查询，进入个人中心时即拉取供导航角标展示 */
  const pendingQuery = useQuery({
    queryKey: [...PROFILE_INVITATION_QUERY_KEY, 'pending-count'],
    queryFn: ({ signal }) => fetchMyInvitationPendingCount({ signal }),
    refetchOnWindowFocus: true,
    staleTime: 0,
  })

  /** 刷新邀请记录和导航上的待处理计数 */
  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: PROFILE_INVITATION_QUERY_KEY })
  }

  /** 接受邀请的二次确认与提交流程 */
  const accept = useConfirmAction<TenantInvitationResult>({
    api: row => fetchMyInvitationAccept(row.id),
    message: row => t('page.profile.invitationAcceptConfirm', { tenant: row?.tenantName ?? '' }),
    beforeOpen: isActionable,
    successMessage: () => t('page.profile.invitationAcceptSuccess'),
    onSuccess: refresh,
  })

  /** 拒绝邀请的二次确认与提交流程 */
  const reject = useConfirmAction<TenantInvitationResult>({
    api: row => fetchMyInvitationReject(row.id),
    message: row => t('page.profile.invitationRejectConfirm', { tenant: row?.tenantName ?? '' }),
    beforeOpen: isActionable,
    successMessage: () => t('page.profile.invitationRejectSuccess'),
    onSuccess: refresh,
  })

  return {
    invitations: computed(() => query.data.value?.data ?? []),
    pendingCount: pendingQuery.data,
    loading: query.isLoading,
    refreshing: query.isFetching,
    hasError: query.isError,
    pageState: paging.stateOf(query.data),
    handlePageChange: paging.handlePageChange,
    handlePageSizeChange: paging.handlePageSizeChange,
    isActionable,
    refresh,
    accept,
    reject,
  }
}

export type UseProfileInvitationsReturn = ReturnType<typeof useProfileInvitations>
