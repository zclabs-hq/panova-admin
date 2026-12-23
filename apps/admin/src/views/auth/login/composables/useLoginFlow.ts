import type { LoginDevice } from '@panova/framework/enums'
import type { IdentityType, OAuthIdentityType, OAuthLoginParams, TenantOption } from '@panova/framework/service/api'
import type { LoginCredential, LoginOutcome } from '@panova/framework/stores/auth'
import type { Ref } from 'vue'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { ROUTE_PATH } from '@panova/framework/constants'
import { RESULT_CODE } from '@panova/framework/enums'
import { getNamespace } from '@panova/framework/router/namespaces'
import { buildPostLoginRedirect } from '@panova/framework/router/transform'
import { BizError } from '@panova/framework/service/request-error'
import { useAuthStore } from '@panova/framework/stores/auth'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { getLoginErrorMessage, parseLoginRedirect, parseOAuthLoginHandoff } from '../shared'

/** 第二步待选状态：登录返回的一次性 `preAuthToken`、候选租户和第一步的“记住我”勾选 */
interface PendingTenantSelection {
  preAuthToken: string
  loginDevice: LoginDevice
  tenantOptions: TenantOption[]
  rememberMe: boolean
}

/** 扫码的平台账号还没有绑定：待绑定令牌、平台和平台账号昵称，用已有账号登录时一并提交 */
export interface PendingOAuthBinding {
  bindToken: string
  loginDevice: LoginDevice
  identityType: OAuthIdentityType
  displayName: Nullable<string>
}

/**
 * 第一步结果为需要选择租户时转成待选状态
 *
 * @param outcome 第一步的结果
 * @param rememberMe 第一步的“记住我”勾选
 * @param loginDevice 发起登录的端类型
 * @returns 第二步的待选状态
 */
function toPendingSelection(outcome: Extract<LoginOutcome, { status: 'tenant-selection' }>, rememberMe: boolean, loginDevice: LoginDevice): PendingTenantSelection {
  return {
    preAuthToken: outcome.preAuthToken,
    tenantOptions: outcome.tenantOptions,
    rememberMe,
    loginDevice,
  }
}

/**
 * 第一步结果为扫码账号未绑定时转成待绑定状态
 *
 * @param outcome 第一步的结果
 * @param loginDevice 发起登录的端类型
 * @returns 待绑定的扫码账号
 */
function toPendingBinding(outcome: Extract<LoginOutcome, { status: 'binding' }>, loginDevice: LoginDevice): PendingOAuthBinding {
  return {
    bindToken: outcome.bindToken,
    identityType: outcome.identityType,
    displayName: outcome.displayName,
    loginDevice,
  }
}

/** 登录安全校验组件接口，getPayload 读取预先计算的结果，reset 重新获取参数并计算 */
export interface PowCaptchaHandle {
  getPayload: () => Promise<string | undefined>
  reset: () => void
}

/** 登录页行为验证弹窗对外提供的方法，对应 `BehaviorCaptchaDialog` 组件的 expose */
export interface BehaviorCaptchaHandle {
  verify: (account: string) => Promise<string | undefined>
}

/**
 * 管理凭据登录、租户选择和扫码账号绑定，按后端结果进入下一步
 * 每次提交使用新的安全校验结果，要求行为验证时通过弹窗后重试
 *
 * @param powCaptcha 登录页挂载的安全校验组件
 * @param behaviorCaptcha 登录页挂载的行为验证弹窗
 * @param onCredentialAccepted 凭据校验通过后的回调，参数为本次使用的登录方式；进入选择租户时也会调用
 * @returns 登录步骤、待选租户、待绑定的扫码账号，以及提交凭据、扫码登录和确认租户的方法
 */
export function useLoginFlow(
  powCaptcha: Readonly<Ref<Nullable<PowCaptchaHandle>>>,
  behaviorCaptcha: Readonly<Ref<Nullable<BehaviorCaptchaHandle>>>,
  onCredentialAccepted?: (type: IdentityType) => void,
) {
  const { t } = useI18n()

  const { router, navigateTo, replaceTo } = useNavigation()

  /** 登录、租户确认和初始化身份的认证状态 */
  const authStore = useAuthStore()

  /** 提交前等待安全校验计算的状态，与登录请求的 loading 合并展示 */
  const { state: isSolvingPow, setTrue: startSolvingPow, setFalse: stopSolvingPow } = useBoolean()

  /** 回调页交回的扫码登录结果，只在进入登录页时读取一次 */
  const handoff = parseOAuthLoginHandoff(router.options.history.state)

  // 待选租户；非空时进入第二步
  const pendingSelection = ref<Nullable<PendingTenantSelection>>(
    handoff?.outcome.status === 'tenant-selection'
      ? toPendingSelection(handoff.outcome, handoff.rememberMe, handoff.loginDevice)
      : null,
  )

  // 待绑定的扫码账号；非空时登录表单只提供填表单的方式，登录成功后完成绑定
  const pendingBinding = ref<Nullable<PendingOAuthBinding>>(
    handoff?.outcome.status === 'binding'
      ? toPendingBinding(handoff.outcome, handoff.loginDevice)
      : null,
  )

  // 交回的结果读取后从浏览历史中去掉，之后刷新登录页不会再用已失效的令牌；登录前想去的地址保留
  onMounted(() => {
    if (!handoff)
      return

    const redirect = parseLoginRedirect(router.options.history.state)

    void replaceTo({
      path: ROUTE_PATH.LOGIN,
      state: redirect
        ? { redirect }
        : {},
      force: true,
    })
  })

  /** 是否正在提交：等待安全校验计算结果或登录请求进行中，期间禁用表单 */
  const isSubmitting = computed(() => authStore.isLoginLoading || isSolvingPow.value)

  /** 提交按钮上的进度文案：安全校验还没计算完时显示安全校验中，请求发出后显示登录中 */
  const submittingText = computed(() => isSolvingPow.value
    ? t('auth.verifying')
    : t('auth.logging'))

  /** 根据预登录租户候选决定当前登录步骤 */
  const step = computed<'form' | 'tenant-selection'>(() =>
    pendingSelection.value ? 'tenant-selection' : 'form',
  )

  /** 登录成功后的跳转：优先回登录前想去的 redirect，否则进当前命名空间的默认首页 */
  function redirectToTarget() {
    navigateTo(buildPostLoginRedirect({
      redirect: parseLoginRedirect(router.options.history.state),
      namespace: authStore.activeNamespace ?? getNamespace('workspace'),
    }))
  }

  /**
   * 业务错误显示后端文案，其余异常统一给通用的登录失败提示，不泄露内部细节
   *
   * @param error 登录过程中捕获到的异常
   */
  function showLoginError(error: unknown) {
    toast.error(getLoginErrorMessage(error, t))
  }

  /**
   * 按第一步的结果进入下一步：已建立登录态时跳转，多租户成员进入选择租户，未绑定的扫码账号进入绑定
   *
   * @param outcome 第一步的结果
   * @param type 本次使用的登录方式
   * @param rememberMe 是否记住登录
   * @param loginDevice 发起登录的端类型
   */
  function continueAfter(outcome: LoginOutcome, type: IdentityType, rememberMe: boolean, loginDevice: LoginDevice) {
    if (outcome.status === 'binding') {
      pendingBinding.value = toPendingBinding(outcome, loginDevice)
      return
    }
    onCredentialAccepted?.(type)
    if (outcome.status === 'tenant-selection') {
      pendingSelection.value = toPendingSelection(outcome, rememberMe, loginDevice)
      powCaptcha.value?.reset()
      return
    }
    redirectToTarget()
  }

  /**
   * 第一步：账号密码或验证码登录；多租户成员切到第二步，其余直接进入对应后台
   * 有待绑定的扫码账号时带上待绑定令牌，凭据校验通过后后端完成绑定，下次默认打开该平台扫码
   *
   * @param credential 登录方式和对应的凭据
   * @param rememberMe 是否记住登录
   * @param captchaToken 图形验证通过后的通行令牌；首次提交时没有
   */
  async function submitCredentials(credential: LoginCredential, rememberMe: boolean, captchaToken?: string) {
    // 1. 取出后台准备的安全校验结果，尚未完成时等待；计算失败时不发送登录请求
    let powPayload: string | undefined
    startSolvingPow()
    try {
      powPayload = await powCaptcha.value?.getPayload()
    }
    catch {
      toast.error(t('auth.powFailed'))
      powCaptcha.value?.reset()
      return
    }
    finally {
      stopSolvingPow()
    }

    // 2. 提交登录；本页提交后不再复用这次计算结果，进入选择租户时也要准备新的一份
    const binding = pendingBinding.value

    try {
      const outcome = await authStore.login(credential, { powPayload, captchaToken }, rememberMe, binding?.bindToken, binding?.loginDevice)

      // 凭据通过即已完成绑定，选择租户时退回表单也不再携带同一个令牌
      if (binding) {
        pendingBinding.value = null
        toast.success(t('auth.oauth.bound', {
          platform: t(`auth.oauth.platform.${binding.identityType}`),
        }))
      }
      continueAfter(outcome, binding?.identityType ?? credential.identityType, rememberMe, binding?.loginDevice ?? 'WEB')
    }
    catch (error) {
      // 3. 登录失败：先准备新的安全校验计算结果；后端要求图形验证时弹窗，其余错误直接提示
      powCaptcha.value?.reset()
      if (error instanceof BizError && error.code === RESULT_CODE.CAPTCHA_REQUIRED) {
        await retryWithCaptcha(credential, rememberMe)
        return
      }
      showLoginError(error)
    }
  }

  /**
   * 行为验证通过后重新提交凭据，通行令牌绑定当前账号且仅可使用一次，关闭弹窗时停止
   *
   * @param credential 登录方式和对应的凭据
   * @param rememberMe 是否记住登录
   */
  async function retryWithCaptcha(credential: LoginCredential, rememberMe: boolean) {
    const captchaToken = await behaviorCaptcha.value?.verify(credential.account.trim())

    if (captchaToken) {
      await submitCredentials(credential, rememberMe, captchaToken)
    }
  }

  /**
   * 扫码登录：在登录页内收到授权码时提交，已绑定的账号直接进入或选择租户，未绑定的进入绑定
   *
   * @param identityType 扫码平台
   * @param params 授权码、state 和“记住我”勾选
   * @returns 请求失败时为 false，调用方据此重新获取二维码
   */
  async function submitOAuth(identityType: OAuthIdentityType, params: OAuthLoginParams): Promise<boolean> {
    try {
      continueAfter(await authStore.oauthLogin(identityType, params), identityType, params.rememberMe === true, params.loginDevice ?? 'WEB')
      return true
    }
    catch (error) {
      showLoginError(error)
      return false
    }
  }

  /** 放弃绑定扫码账号，回到普通登录；待绑定令牌留在服务端到期失效 */
  function cancelBinding() {
    pendingBinding.value = null
  }

  /**
   * 第二步：选定租户后签发正式令牌并进入
   *
   * @param tenantId 目标租户 ID
   */
  async function confirmTenant(tenantId: string) {
    const selection = pendingSelection.value

    if (!selection) {
      return
    }
    try {
      await authStore.completeTenantLogin({
        preAuthToken: selection.preAuthToken,
        tenantId,
        rememberMe: selection.rememberMe,
        loginDevice: selection.loginDevice,
      })
      pendingSelection.value = null
      redirectToTarget()
    }
    catch (error) {
      showLoginError(error)
    }
  }

  /** 返回登录表单并清除本页待选状态；再次选择租户前需要重新登录；不会撤销服务端预登录令牌 */
  function backToForm() {
    pendingSelection.value = null
  }

  return {
    step,
    pendingSelection,
    pendingBinding,
    isSubmitting,
    submittingText,
    submitCredentials,
    submitOAuth,
    cancelBinding,
    confirmTenant,
    backToForm,
  }
}
