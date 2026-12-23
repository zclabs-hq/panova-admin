import type { IdentityStatus } from '@panova/framework/enums'
import type { ContactIdentityType, IdentityType, OAuthAuthorizeResult, OAuthIdentityType, VerifyCodeSendResult } from '@panova/framework/service/api'
import type { IdentityTaskMode, OAuthTaskMode, UseProfileIdentitiesReturn } from './useProfileIdentities'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { getOAuthPlatformLabel, IDENTITY_STATUS, IDENTITY_TYPE, RESULT_CODE } from '@panova/framework/enums'
import { VALIDATION_PATTERN } from '@panova/framework/lib/form'
import { oauthCallbackRelay, pendingOAuthAuthorization } from '@panova/framework/lib/oauth-authorization'
import {
  fetchBindIdentity,
  fetchBindOAuthIdentity,
  fetchIdentityOAuthAuthorize,
  fetchSendIdentityBindCode,
  fetchSendStepUpCode,
  fetchStepUp,
  fetchUnbindIdentity,
} from '@panova/framework/service/api'
import { BizError } from '@panova/framework/service/request-error'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { toast } from '@panova/ui/lib/toast'
import { useCountdown } from '@panova/utils/composables/useCountdown'
import { useRaceGuard } from '@panova/utils/composables/useRaceGuard'
import { composePhone, DEFAULT_PHONE_COUNTRY_CODE, isValidPhone } from '@panova/utils/phone'
import { isOneOf, toNullableText } from '@panova/utils/value'
import { useMutation } from '@tanstack/vue-query'
import { useIntervalFn, useNow } from '@vueuse/core'
import { computed, onScopeDispose, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { findIdentityStatus, PROFILE_CONTACT_TYPES } from '../shared'
import { isOAuthDialogFocus } from './useProfileIdentities'

/** 验证弹窗的两步：验证身份、逐项处理 */
export type IdentityFlowStage = 'auth' | 'tasks'

/** 一项处理完成的结果，决定行内提示 */
export type IdentityTaskDone = 'verify' | 'change' | 'bind' | 'unbind'

/** 一项邮箱或手机号的处理状态 */
export interface IdentityTaskState {
  /** 正在进行的操作，收起时为空 */
  mode: Nullable<IdentityTaskMode>
  /** 换绑或首次绑定时输入的新地址；手机号不含区号 */
  address: string
  /** 换绑或首次绑定手机号时选的国际区号 */
  countryCode: string
  /** 输入的验证码 */
  code: string
  /** 验证码发往的地址；验证当前地址时是完整地址 */
  sentTarget: Nullable<string>
  /** 可以重新发送的时间戳 */
  resendAt: number
  /** 验证码有效分钟数，发送后才有 */
  ttlMinutes: Nullable<number>
  /** 本次打开弹窗后完成的操作 */
  done: Nullable<IdentityTaskDone>
  /** 行内校验提示 */
  error: string
}

/** 第三方账号的处理状态：在当前弹窗内扫码绑定或确认解绑 */
export interface OAuthTaskState {
  identityType: OAuthIdentityType
  mode: OAuthTaskMode
  /** 本次打开弹窗后已完成绑定或解绑 */
  done: boolean
}

/** 授权窗口的三种状态，分别为等待用户确认、等待授权回调和被浏览器拦截 */
export type OAuthPopupState = 'confirm' | 'waiting' | 'blocked'

/** 授权小窗口名称，复用同一窗口避免重复打开多个授权页 */
const OAUTH_POPUP_NAME = 'panova-oauth-bind'

/** 授权小窗口宽度 */
const OAUTH_POPUP_WIDTH = 560

/** 授权小窗口高度 */
const OAUTH_POPUP_HEIGHT = 680

/**
 * 居中打开授权窗口，保留窗口引用以检查打开结果并在授权后关闭窗口
 *
 * @param url 平台授权页地址
 * @returns 新打开的窗口句柄；被浏览器拦截时返回 null
 */
function openOAuthPopup(url: string): Nullable<Window> {
  const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - OAUTH_POPUP_WIDTH) / 2))

  const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - OAUTH_POPUP_HEIGHT) / 2))

  const features = `width=${OAUTH_POPUP_WIDTH},height=${OAUTH_POPUP_HEIGHT},left=${left},top=${top},resizable=yes,scrollbars=yes`

  const popup = window.open(url, OAUTH_POPUP_NAME, features)

  if (!popup || popup.closed)
    return null
  popup.focus()
  return popup
}

/**
 * 检查浏览器是否仍将当前调用视为用户操作，区分需要再次点击和弹窗被拦截两种情况
 *
 * @returns 处于用户激活期或浏览器不支持检测时为 true
 */
function hasTransientUserActivation(): boolean {
  if (typeof navigator === 'undefined' || !('userActivation' in navigator))
    return true
  return navigator.userActivation.isActive
}

/**
 * 生成一项的初始处理状态
 *
 * @returns 未展开、未发送的处理状态
 */
function createTaskState(): IdentityTaskState {
  return {
    mode: null,
    address: '',
    countryCode: DEFAULT_PHONE_COUNTRY_CODE,
    code: '',
    sentTarget: null,
    resendAt: 0,
    ttlMinutes: null,
    done: null,
    error: '',
  }
}

/**
 * 按操作前的状态推出完成结果：已验证的是换绑，会通知原地址；未验证的看是验证原地址还是换了一个；未绑定的是首次绑定
 *
 * @param status 操作前的状态
 * @param mode 本次操作
 * @returns 完成结果
 */
function getDoneResult(status: IdentityStatus, mode: IdentityTaskMode): IdentityTaskDone {
  if (status === IDENTITY_STATUS.VERIFIED)
    return 'change'
  return status === IDENTITY_STATUS.UNVERIFIED && mode === 'verify'
    ? 'verify'
    : 'bind'
}

/**
 * 账号绑定与换绑流程，复用有效的身份验证令牌，第三方绑定经扫码回调完成
 *
 * @param identities 页面级的登录方式状态和身份验证令牌
 * @returns 弹窗当前步骤、表单状态和各项操作
 */
export function useProfileIdentityFlow(identities: UseProfileIdentitiesReturn) {
  const { t } = useI18n()

  /** 重发倒计时 */
  const { secondsUntil, deadlineAfter } = useCountdown()

  const { route } = useNavigation()

  /** 当前步骤 */
  const stage = ref<IdentityFlowStage>('auth')

  /** 本次要处理的第三方账号，打开弹窗时确定；为空时处理邮箱和手机号 */
  const oauthTask = ref<Nullable<OAuthTaskState>>(null)

  /** 当前第三方绑定在弹窗内展示的授权参数 */
  const oauthAuthorization = ref<Nullable<OAuthAuthorizeResult>>(null)

  /** 获取授权参数失败的提示 */
  const oauthErrorMessage = ref('')

  /** 需要外跳授权时小窗口的确认、等待或被拦截状态 */
  const oauthPopupState = ref<Nullable<OAuthPopupState>>(null)

  /** 外部授权地址，供用户在窗口被拦截或关闭后重新打开 */
  const oauthPendingUrl = ref<Nullable<string>>(null)

  /** 当前打开的第三方授权小窗口句柄 */
  let oauthPopupWindow: Nullable<Window> = null

  /** 参数有效期，提前半分钟停止展示 */
  const oauthExpiresAt = ref(0)

  /** 绑定参数过期判断 */
  const now = useNow({
    scheduler: update => useIntervalFn(update, 5000),
  })

  /** 绑定授权参数已到期 */
  const oauthExpired = computed(() => oauthAuthorization.value != null && now.value.getTime() >= oauthExpiresAt.value)

  /** 丢弃关闭弹窗前尚未返回的授权参数 */
  const oauthGuard = useRaceGuard()

  /** 关闭已打开的第三方授权窗口并清理句柄 */
  function closeOAuthPopup() {
    if (oauthPopupWindow && !oauthPopupWindow.closed)
      oauthPopupWindow.close()
    oauthPopupWindow = null
  }

  /** 重置第三方授权状态、丢弃未完成请求并关闭授权窗口 */
  function resetOAuthState() {
    oauthGuard.invalidate()
    closeOAuthPopup()
    oauthAuthorization.value = null
    oauthErrorMessage.value = ''
    oauthPopupState.value = null
    oauthPendingUrl.value = null
  }

  /** 本次要处理的邮箱和手机号，打开弹窗时确定，处理过程中不变 */
  const targetTypes = ref<ContactIdentityType[]>([])

  /** 当前页签对应的联系方式 */
  const activeContactType = ref<ContactIdentityType>(IDENTITY_TYPE.EMAIL)

  /**
   * 切换页签，保留各项表单的输入
   *
   * @param type 选中的联系方式
   */
  function selectContactTab(type: unknown) {
    if (isOneOf(targetTypes.value, type))
      activeContactType.value = type
  }

  /** 邮箱和手机号各自的处理状态 */
  const tasks = reactive<Record<ContactIdentityType, IdentityTaskState>>({
    EMAIL: createTaskState(),
    PHONE: createTaskState(),
  })

  /** 验证身份使用的方式 */
  const stepUpMethod = ref<IdentityType>(IDENTITY_TYPE.ACCOUNT)

  /** 验证身份输入的当前密码 */
  const password = ref('')

  /** 验证身份输入的验证码 */
  const stepUpCode = ref('')

  /** 身份验证码可以重新发送的时间戳 */
  const stepUpResendAt = ref(0)

  /** 验证身份的校验提示 */
  const stepUpError = ref('')

  /** 可用于验证身份的方式：密码总是可用，已验证的邮箱和手机号也可以接收验证码 */
  const stepUpMethods = computed<IdentityType[]>(() => [
    IDENTITY_TYPE.ACCOUNT,
    ...PROFILE_CONTACT_TYPES.filter(type => findIdentityStatus(identities.statuses.value, type)?.status === IDENTITY_STATUS.VERIFIED),
  ])

  /** 已处理的项数 */
  const handledCount = computed(() => targetTypes.value.filter(type => tasks[type].done != null).length)

  /** 本次要处理的项都处理完了 */
  const allDone = computed(() => oauthTask.value
    ? oauthTask.value.done
    : targetTypes.value.length > 0 && handledCount.value >= targetTypes.value.length)

  /** 身份验证码的重发剩余秒数 */
  const stepUpResendSeconds = computed(() => secondsUntil(stepUpResendAt.value))

  /**
   * 某一项验证码的重发剩余秒数
   *
   * @param type 邮箱或手机号
   * @returns 剩余秒数
   */
  function taskResendSeconds(type: ContactIdentityType): number {
    return secondsUntil(tasks[type].resendAt)
  }

  /**
   * 展开一项操作，清空上一次的输入
   *
   * @param type 邮箱或手机号
   * @param mode 验证、换一个或解绑
   */
  function openTask(type: ContactIdentityType, mode: IdentityTaskMode) {
    Object.assign(tasks[type], {
      ...createTaskState(),
      mode,
      done: tasks[type].done,
    })
  }

  /**
   * 收起一项操作
   *
   * @param type 邮箱或手机号
   */
  function closeTask(type: ContactIdentityType) {
    Object.assign(tasks[type], {
      ...createTaskState(),
      done: tasks[type].done,
    })
  }

  /** 进入逐项处理时准备所选联系方式的表单，第三方绑定加载二维码 */
  function enterTasks() {
    stage.value = 'tasks'
    if (oauthTask.value) {
      if (oauthTask.value.mode === 'bind' && !oauthTask.value.done)
        startOAuthBind()
      return
    }

    const focus = identities.dialogFocus.value

    for (const type of targetTypes.value) {
      if (tasks[type].done != null || tasks[type].mode != null)
        continue
      if (focus && !isOAuthDialogFocus(focus) && focus.identityType === type) {
        openTask(type, focus.mode)
        continue
      }

      const status = findIdentityStatus(identities.statuses.value, type)?.status

      if (status !== IDENTITY_STATUS.VERIFIED) {
        openTask(type, status === IDENTITY_STATUS.UNVERIFIED
          ? 'verify'
          : 'change')
      }
    }
  }

  /** 打开弹窗时重置本次流程；令牌有效时跳过验证身份 */
  function start() {
    // 1. 根据打开弹窗时指定的操作，确定本次处理的登录方式
    const focus = identities.dialogFocus.value

    oauthTask.value = focus && isOAuthDialogFocus(focus)
      ? { identityType: focus.identityType, mode: focus.mode, done: false }
      : null
    if (focus && isOAuthDialogFocus(focus)) {
      targetTypes.value = []
    }
    else {
      targetTypes.value = focus
        ? [focus.identityType]
        : identities.pendingContacts.value.map(item => item.identityType).filter(type => isOneOf(PROFILE_CONTACT_TYPES, type))
    }

    // 2. 清空上次的输入、验证码和处理结果，重新从身份验证开始
    activeContactType.value = targetTypes.value[0] ?? IDENTITY_TYPE.EMAIL
    for (const type of PROFILE_CONTACT_TYPES)
      Object.assign(tasks[type], createTaskState())
    stepUpMethod.value = IDENTITY_TYPE.ACCOUNT
    password.value = ''
    stepUpCode.value = ''
    stepUpError.value = ''
    stepUpResendAt.value = 0
    stage.value = 'auth'

    // 3. 页面保存的身份验证令牌仍有效时，直接进入逐项处理
    if (identities.hasValidStepUp.value)
      enterTasks()
  }

  /**
   * 后端要求重新验证身份时回到第一步
   *
   * @param error 请求失败的异常
   */
  function handleFlowError(error: unknown) {
    if (error instanceof BizError && error.code === RESULT_CODE.STEP_UP_REQUIRED) {
      identities.clearStepUp()
      stage.value = 'auth'
    }
  }

  // 令牌在处理途中过期时回到验证身份并清理未完成的扫码状态
  watch(identities.hasValidStepUp, (valid) => {
    if (!valid && stage.value === 'tasks' && identities.dialogOpen.value) {
      resetOAuthState()
      stage.value = 'auth'
    }
  })

  /** 发送身份验证码 */
  const sendStepUpCodeMutation = useMutation({
    mutationFn: (type: IdentityType) => fetchSendStepUpCode(type),
    onSuccess: (result: VerifyCodeSendResult) => {
      stepUpResendAt.value = deadlineAfter(result.resendSeconds)
      toast.success(t('page.profile.identity.codeSentTo', { target: result.maskedTarget }))
    },
  })

  /** 验证身份并保存令牌 */
  const stepUpMutation = useMutation({
    mutationFn: () => fetchStepUp(stepUpMethod.value === IDENTITY_TYPE.ACCOUNT
      ? { identityType: IDENTITY_TYPE.ACCOUNT, password: password.value }
      : {
          identityType: stepUpMethod.value,
          code: stepUpCode.value.trim(),
        }),
    onSuccess: (result) => {
      identities.acceptStepUp(result)
      password.value = ''
      stepUpCode.value = ''
      enterTasks()
    },
  })

  /**
   * 切换验证身份的方式，清掉上一种方式的校验提示
   *
   * @param method 账号密码，或已验证的邮箱、手机号
   */
  function selectStepUpMethod(method: IdentityType) {
    stepUpMethod.value = method
    stepUpError.value = ''
  }

  /**
   * 更新验证身份输入的密码
   *
   * @param value 输入值
   */
  function setPassword(value: string | number) {
    password.value = String(value)
  }

  /**
   * 更新验证身份输入的验证码
   *
   * @param value 输入值
   */
  function setStepUpCode(value: string | number) {
    stepUpCode.value = String(value)
  }

  /**
   * 更新某一项输入的新地址
   *
   * @param type 邮箱或手机号
   * @param value 输入值
   */
  function setTaskAddress(type: ContactIdentityType, value: string | number) {
    tasks[type].address = String(value)
  }

  /**
   * 更新手机号的国际区号
   *
   * @param type 邮箱或手机号
   * @param value 选中的区号
   */
  function setTaskCountryCode(type: ContactIdentityType, value: string) {
    tasks[type].countryCode = value
  }

  /**
   * 更新某一项输入的验证码
   *
   * @param type 邮箱或手机号
   * @param value 输入值
   */
  function setTaskCode(type: ContactIdentityType, value: string | number) {
    tasks[type].code = String(value)
  }

  /** 发送身份验证码 */
  function sendStepUpCode() {
    if (stepUpMethod.value !== IDENTITY_TYPE.ACCOUNT)
      sendStepUpCodeMutation.mutate(stepUpMethod.value)
  }

  /** 校验输入后验证身份 */
  function confirmStepUp() {
    if (stepUpMethod.value === IDENTITY_TYPE.ACCOUNT && password.value.length === 0) {
      stepUpError.value = t('page.profile.identity.passwordRequired')
      return
    }
    if (stepUpMethod.value !== IDENTITY_TYPE.ACCOUNT && !VALIDATION_PATTERN.VERIFY_CODE.test(stepUpCode.value.trim())) {
      stepUpError.value = t('page.profile.identity.codeInvalid')
      return
    }
    stepUpError.value = ''
    stepUpMutation.mutate()
  }

  /**
   * 本项验证码要发往的地址：验证当前地址时取完整地址，换一个时取输入的新地址
   *
   * @param type 邮箱或手机号
   * @returns 地址，未填写时为空
   */
  async function getTaskTarget(type: ContactIdentityType): Promise<Nullable<string>> {
    if (tasks[type].mode === 'verify')
      return identities.loadFullValue(type)

    const address = type === IDENTITY_TYPE.PHONE
      ? composePhone(tasks[type].countryCode, tasks[type].address)
      : tasks[type].address

    return toNullableText(address)
  }

  /** 向本项的地址发送绑定验证码 */
  const sendTaskCodeMutation = useMutation({
    mutationFn: async (type: ContactIdentityType) => {
      // 1. 确定验证码接收地址，换绑手机号时同时校验区号和号码
      const target = await getTaskTarget(type)

      if (!target) {
        tasks[type].error = t(type === IDENTITY_TYPE.EMAIL
          ? 'page.profile.identity.emailRequired'
          : 'page.profile.identity.phoneRequired')
        return null
      }
      if (type === IDENTITY_TYPE.PHONE && tasks[type].mode !== 'verify' && !isValidPhone(tasks[type].countryCode, tasks[type].address)) {
        tasks[type].error = t('phone.invalid')
        return null
      }
      tasks[type].error = ''

      // 2. 发送后记录实际接收地址和重发时间，后续绑定使用这次发送的地址
      const result = await fetchSendIdentityBindCode(type, { stepUpToken: identities.stepUpToken.value ?? '', target })

      tasks[type].sentTarget = target
      tasks[type].resendAt = deadlineAfter(result.resendSeconds)
      tasks[type].ttlMinutes = result.ttlMinutes
      return result
    },
    onError: handleFlowError,
  })

  /** 校验验证码后绑定、换绑或验证 */
  const bindMutation = useMutation({
    mutationFn: async (type: ContactIdentityType) => {
      const previousStatus = findIdentityStatus(identities.statuses.value, type)?.status ?? IDENTITY_STATUS.UNBOUND

      const mode = tasks[type].mode ?? 'change'

      await fetchBindIdentity(type, {
        stepUpToken: identities.stepUpToken.value ?? '',
        target: tasks[type].sentTarget ?? '',
        code: tasks[type].code.trim(),
      })
      return {
        type,
        done: getDoneResult(previousStatus, mode),
      }
    },
    onSuccess: async ({ type, done }) => {
      tasks[type].done = done
      closeTask(type)
      await identities.refresh()
    },
    onError: handleFlowError,
  })

  /** 解绑邮箱或手机号 */
  const unbindMutation = useMutation({
    mutationFn: async (type: ContactIdentityType) => {
      await fetchUnbindIdentity(type, identities.stepUpToken.value ?? '')
      return type
    },
    onSuccess: async (type) => {
      tasks[type].done = 'unbind'
      closeTask(type)
      await identities.refresh()
    },
    onError: handleFlowError,
  })

  /** 切换页签后，加载状态仍归属发起请求的联系方式 */
  const taskCodeSending = computed(() => sendTaskCodeMutation.isPending.value ? sendTaskCodeMutation.variables.value : undefined)

  const taskSubmitting = computed(() => {
    if (bindMutation.isPending.value)
      return bindMutation.variables.value
    if (unbindMutation.isPending.value)
      return unbindMutation.variables.value
    return undefined
  })

  const contactRequestPending = computed(() => taskCodeSending.value != null || taskSubmitting.value != null)

  /** 用身份验证令牌换取授权参数，保存待回调记录后在当前弹窗展示二维码 */
  const oauthBindMutation = useMutation({
    mutationFn: async (identityType: OAuthIdentityType) => {
      closeOAuthPopup()
      oauthAuthorization.value = null
      oauthErrorMessage.value = ''
      oauthPopupState.value = null
      oauthPendingUrl.value = null
      await oauthGuard.run(async (isStale) => {
        try {
          // 1. 获取当前用户和会话绑定的授权参数，关闭弹窗后不再写回
          const result = await fetchIdentityOAuthAuthorize(identityType, identities.stepUpToken.value ?? '')

          if (isStale())
            return
          pendingOAuthAuthorization.save({
            identityType,
            state: result.state,
            loginDevice: result.loginDevice,
            purpose: 'BIND',
            rememberMe: false,
            redirect: null,
            returnTo: {
              path: route.path,
              state: { profileSection: 'security' },
            },
          })

          // 2. 全部平台统一在当前弹窗内展示授权面板
          oauthAuthorization.value = result
          oauthExpiresAt.value = Date.now() + result.expiresInSeconds * 1000 - 30_000
        }
        catch (error) {
          if (!isStale()) {
            handleFlowError(error)
            oauthErrorMessage.value = error instanceof BizError
              ? error.message
              : t('auth.oauth.loadFailed')
          }
        }
      })
    },
    onError: handleFlowError,
  })

  /** 提交内嵌组件或小窗口回传的授权码完成绑定 */
  const oauthCompleteBindMutation = useMutation({
    mutationFn: async (params: { identityType: OAuthIdentityType, code: string, state: string }) => {
      await fetchBindOAuthIdentity(params.identityType, { code: params.code, state: params.state })
      return params.identityType
    },
    onSuccess: async (identityType) => {
      if (oauthTask.value?.identityType === identityType)
        oauthTask.value.done = true
      oauthAuthorization.value = null
      oauthPopupState.value = null
      oauthPendingUrl.value = null
      toast.success(t('auth.oauth.bound', {
        platform: getOAuthPlatformLabel(identityType, t),
      }))
      await identities.refresh()
    },
    onError: (error) => {
      handleFlowError(error)
      toastRequestError(error)
      if (identities.dialogOpen.value && stage.value === 'tasks' && oauthTask.value?.mode === 'bind' && !oauthTask.value.done)
        startOAuthBind()
    },
  })

  /**
   * 收到页面内授权码或小窗口回传结果后提交绑定
   *
   * @param code 平台签发的授权码
   * @param state 平台带回的 state
   */
  function completeOAuthBind(code: string, state: string) {
    const current = oauthAuthorization.value

    if (!current || current.state !== state)
      return
    pendingOAuthAuthorization.take(current.identityType, state)
    closeOAuthPopup()
    oauthAuthorization.value = null
    oauthPopupState.value = null
    oauthPendingUrl.value = null
    oauthCompleteBindMutation.mutate({
      identityType: current.identityType,
      code,
      state,
    })
  }

  /**
   * 在居中窗口中打开官方授权页，参数到期时先重新获取
   *
   * @param url 官方授权地址
   */
  function leaveOAuth(url: string) {
    if (oauthExpired.value) {
      startOAuthBind()
      return
    }
    oauthPendingUrl.value = url

    const userActivated = hasTransientUserActivation()

    const popup = openOAuthPopup(url)

    oauthPopupWindow = popup
    if (popup) {
      oauthPopupState.value = 'waiting'
    }
    else {
      oauthPopupState.value = userActivated
        ? 'blocked'
        : 'confirm'
    }
  }

  /** 重新打开第三方授权窗口，授权参数已过期或地址缺失时先刷新参数 */
  function reopenOAuthPopup() {
    if (oauthExpired.value || !oauthPendingUrl.value) {
      startOAuthBind()
      return
    }
    leaveOAuth(oauthPendingUrl.value)
  }

  /** 接收授权小窗口回传的结果并在原页面内完成绑定 */
  const stopCallbackRelay = oauthCallbackRelay.subscribe((payload) => {
    const current = oauthAuthorization.value

    const task = oauthTask.value

    if (!identities.dialogOpen.value
      || stage.value !== 'tasks'
      || task?.mode !== 'bind'
      || task.done
      || !current
      || current.identityType !== payload.identityType
      || current.state !== payload.state) {
      return false
    }
    if (!payload.code) {
      pendingOAuthAuthorization.take(current.identityType, payload.state)
      closeOAuthPopup()
      oauthPopupState.value = null
      oauthPendingUrl.value = null
      toast.error(t('auth.oauth.denied', {
        platform: getOAuthPlatformLabel(current.identityType, t),
      }))
      startOAuthBind()
      return true
    }
    completeOAuthBind(payload.code, payload.state)
    return true
  })

  onScopeDispose(() => {
    stopCallbackRelay()
    closeOAuthPopup()
  })

  /** 解绑第三方账号 */
  const oauthUnbindMutation = useMutation({
    mutationFn: (identityType: OAuthIdentityType) => fetchUnbindIdentity(identityType, identities.stepUpToken.value ?? ''),
    onSuccess: async () => {
      if (oauthTask.value)
        oauthTask.value.done = true
      await identities.refresh()
    },
    onError: handleFlowError,
  })

  /** 前往平台扫码绑定当前第三方账号 */
  function startOAuthBind() {
    if (oauthTask.value)
      oauthBindMutation.mutate(oauthTask.value.identityType)
  }

  /** 确认解绑当前第三方账号 */
  function confirmOAuthUnbind() {
    if (oauthTask.value)
      oauthUnbindMutation.mutate(oauthTask.value.identityType)
  }

  /**
   * 发送本项的验证码
   *
   * @param type 邮箱或手机号
   */
  function sendTaskCode(type: ContactIdentityType) {
    if (!contactRequestPending.value)
      sendTaskCodeMutation.mutate(type)
  }

  /**
   * 校验输入后提交本项
   *
   * @param type 邮箱或手机号
   */
  function confirmTask(type: ContactIdentityType) {
    if (contactRequestPending.value)
      return
    if (!tasks[type].sentTarget) {
      tasks[type].error = t('page.profile.identity.sendCodeFirst')
      return
    }
    if (!VALIDATION_PATTERN.VERIFY_CODE.test(tasks[type].code.trim())) {
      tasks[type].error = t('page.profile.identity.codeInvalid')
      return
    }
    tasks[type].error = ''
    bindMutation.mutate(type)
  }

  /**
   * 确认解绑本项
   *
   * @param type 邮箱或手机号
   */
  function confirmUnbind(type: ContactIdentityType) {
    if (!contactRequestPending.value)
      unbindMutation.mutate(type)
  }

  // 每次打开弹窗都从头开始；令牌仍有效时直接进入逐项处理
  // 从平台页面返回时页面可能直接从浏览器缓存恢复，上一次前往平台的状态一并清掉
  watch(identities.dialogOpen, (open) => {
    resetOAuthState()
    if (!open)
      return
    oauthBindMutation.reset()
    oauthCompleteBindMutation.reset()
    oauthUnbindMutation.reset()
    start()
  }, { immediate: true })

  return {
    stage,
    targetTypes,
    activeContactType,
    selectContactTab,
    tasks,
    oauthTask,
    oauthAuthorization,
    oauthErrorMessage,
    oauthPopupState,
    oauthExpired,
    leaveOAuth,
    reopenOAuthPopup,
    completeOAuthBind,
    stepUpMethod,
    stepUpMethods,
    password,
    stepUpCode,
    stepUpError,
    stepUpResendSeconds,
    handledCount,
    allDone,
    stepUpSubmitting: stepUpMutation.isPending,
    stepUpCodeSending: sendStepUpCodeMutation.isPending,
    taskCodeSending,
    taskSubmitting,
    contactRequestPending,
    oauthFetching: oauthBindMutation.isPending,
    oauthBinding: oauthCompleteBindMutation.isPending,
    oauthSubmitting: oauthUnbindMutation.isPending,
    taskResendSeconds,
    selectStepUpMethod,
    setPassword,
    setStepUpCode,
    setTaskAddress,
    setTaskCountryCode,
    setTaskCode,
    sendStepUpCode,
    confirmStepUp,
    openTask,
    closeTask,
    sendTaskCode,
    confirmTask,
    confirmUnbind,
    startOAuthBind,
    confirmOAuthUnbind,
  }
}

export type UseProfileIdentityFlowReturn = ReturnType<typeof useProfileIdentityFlow>
