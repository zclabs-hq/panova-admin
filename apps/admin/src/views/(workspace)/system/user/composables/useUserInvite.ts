import type { TenantInvitationIdentityType, TenantInvitationResult } from '@panova/framework/service/api'
import { useQueryPagination } from '@panova/framework/composables/useQueryPagination'
import { IDENTITY_TYPE, TENANT_INVITATION_STATUS } from '@panova/framework/enums'
import {
  fetchTenantInvitationCancel,
  fetchTenantInvitationCreate,
  fetchTenantInvitationPage,
} from '@panova/framework/service/api'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { useAuthStore } from '@panova/framework/stores/auth'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

/** 本租户发出的邀请查询键 */
const SENT_INVITATION_QUERY_KEY = 'tenant-sent-invitations'

/**
 * 判断是否显示撤销操作
 *
 * @param row 当前邀请
 * @returns 邀请待处理，且未过有效截止时间时返回 `true`
 */
function isCancelable(row: TenantInvitationResult): boolean {
  return row.status === TENANT_INVITATION_STATUS.PENDING
    && (!row.expireAt || Date.parse(row.expireAt) > Date.now())
}

/**
 * 在租户工作区邀请已有账号，并分页查看发出的邀请
 *
 * @returns 弹窗、分页和邀请操作状态
 */
export function useUserInvite() {
  const { t } = useI18n()

  const authStore = useAuthStore()

  const queryClient = useQueryClient()

  /** 邀请弹窗开关 */
  const { state: open, setTrue: show, setFalse: hide } = useBoolean()

  /** 是否正在提交邀请请求 */
  const { state: submitting, setTrue: startSubmit, setFalse: stopSubmit } = useBoolean()

  /** 分别记录正在撤销的邀请 ID，避免对同一条邀请重复请求 */
  const cancelingIds = ref<ReadonlySet<string>>(new Set())

  /** 查找方式由操作者选定，避免把纯数字账号当成手机号 */
  const identityType = ref<TenantInvitationIdentityType>(IDENTITY_TYPE.ACCOUNT)

  /** 输入框中的目标登录标识 */
  const identifier = ref('')

  /** 去除首尾空白后的查找标识，手机号和邮箱由后端按绑定规则统一格式 */
  const lookupValue = computed(() => identifier.value.trim())

  /** 发出和管理租户邀请所需的按钮权限 */
  const canInvite = computed(() => authStore.hasPerm('sys:user:invite'))

  /** 具备邀请权限、已填写标识且未在提交中时允许提交 */
  const canSubmit = computed(() => canInvite.value && lookupValue.value.length > 0 && !submitting.value)

  /** 当前租户 ID，用于隔离查询缓存与分页状态 */
  const tenantId = computed(() => authStore.workspace?.tenant?.id)

  /** 已发出邀请列表的分页状态，切换租户时自动重置 */
  const paging = useQueryPagination([tenantId])

  /** 当前租户已发出邀请的分页查询，翻页时保留当前记录，切换租户时不沿用旧数据 */
  const query = useQuery({
    queryKey: computed(() => [
      SENT_INVITATION_QUERY_KEY,
      tenantId.value,
      paging.pageNo.value,
      paging.pageSize.value,
    ]),
    queryFn: ({ signal }) => fetchTenantInvitationPage({
      pageNo: paging.pageNo.value,
      pageSize: paging.pageSize.value,
    }, { signal }),
    enabled: computed(() => open.value && canInvite.value && tenantId.value != null),
    placeholderData: (previous, previousQuery) => previousQuery?.queryKey[1] === tenantId.value
      ? previous
      : undefined,
    staleTime: 0,
  })

  /** 刷新当前租户的邀请记录 */
  async function refresh() {
    await queryClient.invalidateQueries({
      queryKey: [SENT_INVITATION_QUERY_KEY, tenantId.value],
    })
  }

  /** 提交邀请请求，成功后清空输入并回到第一页 */
  async function handleSubmit() {
    // 1. 未填写登录标识或正在提交时，不再发送请求
    if (!canSubmit.value)
      return

    startSubmit()
    try {
      // 2. 成功响应只表示请求已处理，不能据此确认邀请已发出
      await fetchTenantInvitationCreate({
        identityType: identityType.value,
        identifier: lookupValue.value,
      })

      toast.success(t('page.system.user.inviteRequestSubmitted'))
      identifier.value = ''

      // 3. 最新邀请排在第一页，回到第一页后重新读取服务端记录
      paging.reset()
      await refresh()
    }
    catch (error) {
      toastRequestError(error)
    }
    finally {
      stopSubmit()
    }
  }

  /**
   * 撤销一条待处理邀请，成功后刷新列表
   *
   * @param row 要撤销的邀请
   */
  async function handleCancel(row: TenantInvitationResult) {
    if (cancelingIds.value.has(row.id) || !isCancelable(row))
      return

    cancelingIds.value = new Set([...cancelingIds.value, row.id])
    try {
      await fetchTenantInvitationCancel(row.id)
      toast.success(t('page.system.user.invitationCancelSuccess'))
      await refresh()
    }
    catch (error) {
      toastRequestError(error)
    }
    finally {
      // 保留其他仍在撤销的邀请，只移除本次请求的 ID
      const next = new Set(cancelingIds.value)

      next.delete(row.id)
      cancelingIds.value = next
    }
  }

  /**
   * 切换查找方式时清空旧值，避免把上一种方式的输入提交给另一种查找
   *
   * @param value 用户选定的查找方式
   */
  function setIdentityType(value: unknown) {
    if (value === identityType.value)
      return

    if (value === IDENTITY_TYPE.ACCOUNT || value === IDENTITY_TYPE.PHONE || value === IDENTITY_TYPE.EMAIL) {
      identityType.value = value
      identifier.value = ''
    }
  }

  /**
   * 保存输入的登录标识
   *
   * @param value 输入框当前值
   */
  function setIdentifier(value: string | number) {
    identifier.value = String(value)
  }

  /** 每次打开从登录账号开始，从第一页读取已发出的邀请 */
  function handleOpenDialog() {
    identityType.value = IDENTITY_TYPE.ACCOUNT
    identifier.value = ''
    paging.reset()
    show()
  }

  /** 关闭邀请弹窗 */
  function handleCloseDialog() {
    hide()
  }

  return {
    open,
    submitting,
    identityType,
    setIdentityType,
    identifier,
    setIdentifier,
    invitations: computed(() => query.data.value?.data ?? []),
    loading: query.isLoading,
    refreshing: query.isFetching,
    hasError: query.isError,
    pageState: paging.stateOf(query.data),
    handlePageChange: paging.handlePageChange,
    handlePageSizeChange: paging.handlePageSizeChange,
    cancelingIds,
    canSubmit,
    canInvite,
    isCancelable,
    handleSubmit,
    handleCancel,
    handleOpenDialog,
    handleCloseDialog,
    refresh,
  }
}

export type UseUserInviteReturn = ReturnType<typeof useUserInvite>
