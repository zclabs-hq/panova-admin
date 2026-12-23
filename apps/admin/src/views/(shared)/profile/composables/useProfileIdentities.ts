import type { ContactIdentityType, IdentityStatusResult, OAuthIdentityType, StepUpResult } from '@panova/framework/service/api'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, IDENTITY_STATUS, IDENTITY_TYPE, isOAuthIdentityType } from '@panova/framework/enums'
import { fetchCurrentUserIdentities, fetchCurrentUserIdentityValue } from '@panova/framework/service/api'
import { useAuthStore } from '@panova/framework/stores/auth'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useCountdown } from '@panova/utils/composables/useCountdown'
import { getKeys } from '@panova/utils/object'
import { isEnumValue } from '@panova/utils/value'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { findIdentityStatus, listPendingContacts, PROFILE_CONTACT_TYPES } from '../shared'

/** 当前用户登录方式状态的查询键 */
const profileIdentityKeys = {
  all: ['profile', 'identities'],
}

/** 逐项处理时一项的操作：验证当前地址、换一个地址（含首次绑定）、解绑 */
export type IdentityTaskMode = 'verify' | 'change' | 'unbind'

/** 第三方账号的操作：扫码绑定、解绑 */
export type OAuthTaskMode = 'bind' | 'unbind'

/** 打开验证弹窗时要直接处理的一项：邮箱或手机号，或者某个第三方账号；为空表示一起处理全部待办的邮箱和手机号 */
export type IdentityDialogFocus =
  | { identityType: ContactIdentityType, mode: IdentityTaskMode }
  | { identityType: OAuthIdentityType, mode: OAuthTaskMode }

/** 处理第三方账号的弹窗焦点 */
export type OAuthDialogFocus = Extract<IdentityDialogFocus, { mode: OAuthTaskMode }>

/**
 * 判断弹窗焦点是否为第三方账号
 *
 * @param focus 弹窗焦点
 * @returns 是第三方账号时为 true
 */
export function isOAuthDialogFocus(focus: IdentityDialogFocus): focus is OAuthDialogFocus {
  return isOAuthIdentityType(focus.identityType)
}

/**
 * 当前用户的登录方式：状态查询、完整地址查看、验证身份的令牌和验证弹窗开关
 * 身份验证令牌只放在页面内存里，刷新页面后需要重新验证
 *
 * @returns 登录方式状态、完整地址、身份验证令牌和弹窗状态
 */
export function useProfileIdentities() {
  const { t } = useI18n()

  /** 身份类型字典 */
  const identityTypeDict = useDict(DICT_TYPE.IDENTITY_TYPE)

  /** 绑定、解绑后刷新状态 */
  const queryClient = useQueryClient()

  /** 查询登录方式和修改密码使用不同的权限 */
  const authStore = useAuthStore()

  const canQuery = computed(() => authStore.hasPerm('sys:user:me:identity'))

  /** 账号、邮箱和手机号的验证状态 */
  const query = useQuery({
    queryKey: profileIdentityKeys.all,
    queryFn: fetchCurrentUserIdentities,
    enabled: canQuery,
  })

  /** 接口固定返回账号、邮箱和手机号，缺项时不能推断密码修改记录或绑定状态 */
  const statuses = computed<IdentityStatusResult[]>(() => {
    const rows = query.data.value

    if (!canQuery.value || !query.isSuccess.value || !Array.isArray(rows) || !rows.every(row => isEnumValue(IDENTITY_STATUS, row?.status)))
      return []

    const account = findIdentityStatus(rows, IDENTITY_TYPE.ACCOUNT)

    if (account?.status !== IDENTITY_STATUS.VERIFIED)
      return []

    const updatedAt = account.credentialUpdatedAt

    if (updatedAt !== null && (typeof updatedAt !== 'string' || !Number.isFinite(Date.parse(updatedAt))))
      return []

    return PROFILE_CONTACT_TYPES.every(type => findIdentityStatus(rows, type))
      ? rows
      : []
  })

  /** 没有查询权限时不显示失败提示 */
  const failed = computed(() => canQuery.value && !query.isLoading.value && statuses.value.length === 0)

  /** 未验证或未绑定的邮箱和手机号，未验证在前 */
  const pendingContacts = computed(() => listPendingContacts(statuses.value))

  /** 未验证的数量，导航上的琥珀点据此显示 */
  const unverifiedCount = computed(() => pendingContacts.value.filter(item => item.status === IDENTITY_STATUS.UNVERIFIED).length)

  /** 已查询过的完整地址；绑定、解绑后清空重新查询 */
  const fullValues = reactive<Partial<Record<ContactIdentityType, Nullable<string>>>>({})

  /** 当前显示完整地址的方式 */
  const revealed = reactive<Partial<Record<ContactIdentityType, boolean>>>({})

  /**
   * 读取完整地址，查过一次后复用
   *
   * @param identityType 邮箱或手机号
   * @returns 完整地址，没有时为空
   */
  async function loadFullValue(identityType: ContactIdentityType): Promise<Nullable<string>> {
    if (identityType in fullValues)
      return fullValues[identityType] ?? null

    const result = await fetchCurrentUserIdentityValue(identityType)

    fullValues[identityType] = result.value
    return result.value
  }

  /**
   * 切换显示完整地址或掩码
   *
   * @param identityType 邮箱或手机号
   */
  async function toggleReveal(identityType: ContactIdentityType) {
    if (revealed[identityType]) {
      revealed[identityType] = false
      return
    }
    await loadFullValue(identityType)
    revealed[identityType] = true
  }

  /**
   * 查看完整地址按钮的名称，随当前开关在“显示”和“隐藏”之间切换
   *
   * @param identityType 邮箱或手机号
   * @returns 按钮名称
   */
  function revealLabel(identityType: ContactIdentityType): string {
    const name = identityTypeDict.label(identityType)

    return revealed[identityType]
      ? t('page.profile.identity.hideFull', { name })
      : t('page.profile.identity.showFull', { name })
  }

  /**
   * 按当前开关显示完整地址或掩码
   *
   * @param identityType 邮箱或手机号
   * @returns 展示用地址，未绑定时为空
   */
  function displayValue(identityType: ContactIdentityType): Nullable<string> {
    const status = findIdentityStatus(statuses.value, identityType)

    if (!status || status.status === IDENTITY_STATUS.UNBOUND)
      return null
    return revealed[identityType]
      ? (fullValues[identityType] ?? status.maskedValue)
      : status.maskedValue
  }

  /** 身份验证令牌的剩余时间 */
  const { secondsUntil, deadlineAfter } = useCountdown()

  /** 验证身份后的令牌 */
  const stepUpToken = ref<Nullable<string>>(null)

  /** 令牌过期的时间戳 */
  const stepUpExpiresAt = ref(0)

  /** 令牌剩余秒数，过期后为 0 */
  const stepUpRemainingSeconds = computed(() =>
    stepUpToken.value
      ? secondsUntil(stepUpExpiresAt.value)
      : 0,
  )

  /** 令牌是否仍可用 */
  const hasValidStepUp = computed(() => stepUpRemainingSeconds.value > 0)

  /**
   * 保存验证身份的结果
   *
   * @param result 后端签发的令牌和有效秒数
   */
  function acceptStepUp(result: StepUpResult) {
    stepUpToken.value = result.stepUpToken
    stepUpExpiresAt.value = deadlineAfter(result.expiresInSeconds)
  }

  /** 令牌过期或后端要求重新验证身份时清除 */
  function clearStepUp() {
    stepUpToken.value = null
    stepUpExpiresAt.value = 0
  }

  /** 验证弹窗的开关 */
  const { state: dialogOpen, setTrue: showDialog, setFalse: hideDialog } = useBoolean()

  // 查询失败或失去权限后，停止绑定，避免沿用旧的账号状态
  watch(statuses, (rows) => {
    if (rows.length === 0) {
      hideDialog()
      clearStepUp()
    }
  })

  /** 打开弹窗时要直接处理的一项 */
  const dialogFocus = ref<Nullable<IdentityDialogFocus>>(null)

  /**
   * 打开验证弹窗
   *
   * @param focus 要直接处理的一项；不传时一起处理全部待办
   */
  function handleOpenDialog(focus?: IdentityDialogFocus) {
    dialogFocus.value = focus ?? null
    showDialog()
  }

  /** 绑定、换绑或解绑后刷新状态，并清掉缓存的完整地址 */
  async function refresh() {
    for (const key of getKeys(fullValues)) {
      delete fullValues[key]
      revealed[key] = false
    }
    await queryClient.invalidateQueries({ queryKey: profileIdentityKeys.all })
  }

  return {
    statuses,
    loading: query.isLoading,
    refreshing: query.isFetching,
    failed,
    pendingContacts,
    unverifiedCount,
    revealed,
    loadFullValue,
    toggleReveal,
    revealLabel,
    displayValue,
    stepUpToken,
    stepUpRemainingSeconds,
    hasValidStepUp,
    acceptStepUp,
    clearStepUp,
    dialogOpen,
    handleCloseDialog: hideDialog,
    dialogFocus,
    handleOpenDialog,
    refresh,
  }
}

export type UseProfileIdentitiesReturn = ReturnType<typeof useProfileIdentities>
