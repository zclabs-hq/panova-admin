import type { LoginSessionResult } from '@panova/framework/service/api'
import { useConfirmAction } from '@panova/framework/composables/table-page'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, isLoginSessionActive } from '@panova/framework/enums'
import { fetchMyLoginSessionRevoke, fetchMyLoginSessionRevokeOthers, fetchMyLoginSessions } from '@panova/framework/service/api'
import { toast } from '@panova/ui/lib/toast'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatProfileSessionTitle } from '../shared'

/** 当前用户登录设备列表的查询键 */
const profileLoginSessionKeys = {
  all: ['profile', 'login-sessions'],
}

/**
 * 判断会话是否为本机当前登录，以后端按当前令牌写入的 `current` 为准
 *
 * @param row 会话行
 * @returns 判定为本机当前登录时返回 true
 */
function isCurrent(row: LoginSessionResult): boolean {
  return row.current === true
}

/**
 * 只有活跃且不是本机的会话才能退出；本机通过右上角的退出登录退出
 *
 * @param row 会话行
 * @returns 允许在此退出时返回 true
 */
function canRevoke(row: LoginSessionResult): boolean {
  return isLoginSessionActive(row.status) && !isCurrent(row)
}

/**
 * 当前用户的登录设备列表与退出设备流程
 *
 * @returns 登录设备列表、当前设备判断和退出设备确认弹窗
 */
export function useProfileLoginSessions() {
  const { t } = useI18n()

  /** 登录设备字典 */
  const deviceDict = useDict(DICT_TYPE.LOGIN_DEVICE)

  /** 退出设备后刷新登录会话列表 */
  const queryClient = useQueryClient()

  /** 当前用户的全部登录设备查询 */
  const query = useQuery({
    queryKey: profileLoginSessionKeys.all,
    queryFn: fetchMyLoginSessions,
  })

  /** 查询完成后的设备会话列表 */
  const sessions = computed<LoginSessionResult[]>(() => query.data.value ?? [])

  /** 排除当前会话后可撤销的活跃会话数 */
  const otherActiveCount = computed(() => sessions.value.filter(canRevoke).length)

  /** 代入登录没有普通会话，无法识别当前会话时禁止批量下线 */
  const hasCurrentSession = computed(() => sessions.value.some(isCurrent))

  /** 列表中能找到当前会话且还有其他活跃会话时，允许批量下线 */
  const canRevokeOthers = computed(() => hasCurrentSession.value && otherActiveCount.value > 0)

  /** 退出其他设备的确认、请求与列表刷新流程 */
  const revoke = useConfirmAction<LoginSessionResult>({
    api: row => fetchMyLoginSessionRevoke(row.id),
    message: row => t('page.profile.exitDeviceConfirm', {
      target: row
        ? formatProfileSessionTitle(row, deviceDict.label)
        : '',
    }),
    beforeOpen: (row) => {
      // 当前设备不能在这里退出，提示用户改用右上角退出登录
      if (isCurrent(row)) {
        toast.info(t('page.profile.currentSessionLocked'))
        return false
      }
      return isLoginSessionActive(row.status)
    },
    successMessage: () => t('page.profile.loginSessionRevokeSuccess'),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: profileLoginSessionKeys.all })
    },
  })

  /** 确认后撤销其他活跃会话，成功后刷新设备列表 */
  const revokeOthers = useConfirmAction<number>({
    api: () => fetchMyLoginSessionRevokeOthers(),
    message: count => t('page.profile.exitOtherDevicesConfirm', { count: count ?? otherActiveCount.value }),
    beforeOpen: count => hasCurrentSession.value && count > 0,
    successMessage: () => t('page.profile.exitOtherDevicesSuccess'),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: profileLoginSessionKeys.all })
    },
  })

  /** 单次下线或批量下线请求是否仍在处理 */
  const revokeSubmitting = computed(() =>
    Boolean(revoke.dialog.submitting?.value || revokeOthers.dialog.submitting?.value),
  )

  /** 重新请求当前用户的登录设备列表 */
  async function refresh() {
    await query.refetch()
  }

  return {
    sessions,
    otherActiveCount,
    canRevokeOthers,
    loading: query.isLoading,
    refreshing: query.isFetching,
    revokeSubmitting,
    isCurrent,
    canRevoke,
    refresh,
    revoke,
    revokeOthers,
  }
}

export type UseProfileLoginSessionsReturn = ReturnType<typeof useProfileLoginSessions>
