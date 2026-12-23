import type { OAuthIdentityType, OAuthPendingAuthorization } from '@panova/framework/service/api'
import type { OAuthLoginHandoff } from '../shared'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { ROUTE_PATH } from '@panova/framework/constants'
import { oauthCallbackRelay, parseOAuthProviderSegment, pendingOAuthAuthorization } from '@panova/framework/lib/oauth-authorization'
import { getNamespace } from '@panova/framework/router/namespaces'
import { buildPostLoginRedirect } from '@panova/framework/router/transform'
import { fetchBindOAuthIdentity } from '@panova/framework/service/api'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { useAuthStore } from '@panova/framework/stores/auth'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { getLoginErrorMessage, OAUTH_LOGIN_HANDOFF_STATE_KEY } from '../shared'
import { rememberLoginMethod } from './useLoginMethod'

/** 关闭当前授权回调窗口 */
function closeWindow() {
  window.close()
}

/**
 * 校验平台和 state 后完成扫码登录或绑定，需要后续处理时交回登录页
 *
 * @returns 页面提示用的平台名称
 */
export function useOAuthCallback() {
  const { t } = useI18n()

  const { route, replaceTo } = useNavigation()

  /** 扫码登录和会话初始化 */
  const authStore = useAuthStore()

  /** 回调的平台，路由参数不是已知平台时为 null */
  const identityType = parseOAuthProviderSegment(route.params.provider)

  /** 页面提示用的平台名称 */
  const platform = computed(() => (identityType
    ? t(`auth.oauth.platform.${identityType}`)
    : ''))

  /** 绑定结果已成功回传给发起绑定的原页面 */
  const { state: completedInOpener, setTrue: markCompletedInOpener } = useBoolean()

  /**
   * 读取回调地址中的参数
   *
   * @param key 参数名
   * @returns 非空字符串，没有时为 null
   */
  function getQueryValue(key: string): Nullable<string> {
    const value = route.query[key]

    return typeof value === 'string' && value.length > 0
      ? value
      : null
  }

  /**
   * 回到登录页，保留登录前想去的地址
   *
   * @param redirect 登录前想去的地址
   * @param handoff 需要登录页继续处理的扫码登录结果
   */
  async function backToLogin(redirect: Nullable<string>, handoff?: OAuthLoginHandoff) {
    await replaceTo({
      path: ROUTE_PATH.LOGIN,
      state: {
        ...(redirect
          ? { redirect }
          : {}),
        ...(handoff
          ? { [OAUTH_LOGIN_HANDOFF_STATE_KEY]: handoff }
          : {}),
      },
    })
  }

  /**
   * 回到发起绑定的页面；回调页不经过会话初始化，先初始化再跳转，否则守卫初始化后的重定向会丢失路由 state
   *
   * @param pending 发起绑定时保存的记录
   */
  async function backAfterBind(pending: OAuthPendingAuthorization) {
    if (!authStore.isInitialized) {
      try {
        await authStore.initAuth()
      }
      catch {
        // 初始化失败时交给路由守卫按原流程处理，这里只负责跳转
      }
    }
    await replaceTo(pending.returnTo
      ? { path: pending.returnTo.path, state: pending.returnTo.state }
      : ROUTE_PATH.PROFILE)
  }

  /**
   * 扫码登录：已绑定的账号直接进入，多租户成员和未绑定的平台账号交给登录页继续
   *
   * @param type 扫码平台
   * @param pending 发起时保存的记录
   * @param code 授权码
   * @param state 回调带回的 state
   */
  async function completeLogin(type: OAuthIdentityType, pending: OAuthPendingAuthorization, code: string, state: string) {
    try {
      // 1. 用本次授权码换取登录结果，沿用发起扫码时的“记住我”选择
      const outcome = await authStore.oauthLogin(type, {
        code,
        state,
        rememberMe: pending.rememberMe,
        loginDevice: pending.loginDevice,
      })

      // 平台账号未绑定时尚未建立系统登录会话，不记为上次的登录方式
      if (outcome.status !== 'binding')
        rememberLoginMethod(type)

      // 2. 仍需选择租户或绑定账号时，交回登录页继续处理
      if (outcome.status !== 'authenticated') {
        await backToLogin(pending.redirect, {
          identityType: type,
          rememberMe: pending.rememberMe,
          loginDevice: pending.loginDevice,
          outcome,
        })
        return
      }

      // 3. 已建立登录会话时，按当前工作区和登录前目标进入后台
      await replaceTo(buildPostLoginRedirect({
        redirect: pending.redirect,
        namespace: authStore.activeNamespace ?? getNamespace('workspace'),
      }))
    }
    catch (error) {
      toast.error(getLoginErrorMessage(error, t))
      await backToLogin(pending.redirect)
    }
  }

  /**
   * 绑定第三方账号：提交授权码后回到发起绑定的页面，失败原因用提示显示
   *
   * @param type 扫码平台
   * @param pending 发起时保存的记录
   * @param code 授权码
   * @param state 回调带回的 state
   */
  async function completeBind(type: OAuthIdentityType, pending: OAuthPendingAuthorization, code: string, state: string) {
    // 绑定要在发起时的会话里完成，会话已失效时只能重新登录后再绑定
    if (!authStore.isLoggedIn) {
      toast.error(t('auth.oauth.bindSessionExpired'))
      await backToLogin(null)
      return
    }
    try {
      await fetchBindOAuthIdentity(type, { code, state })
      toast.success(t('auth.oauth.bound', { platform: platform.value }))
    }
    catch (error) {
      toastRequestError(error)
    }
    await backAfterBind(pending)
  }

  /** 核对回调参数后按用途处理 */
  async function handleCallback() {
    // 授权码；钉钉回调使用 authCode
    const code = getQueryValue('code') ?? getQueryValue('authCode')

    const state = getQueryValue('state')

    const peeked = identityType && state
      ? pendingOAuthAuthorization.peek(identityType, state)
      : null

    // 授权窗口先将结果发回原页面，未收到确认时再由当前页处理回调
    if (identityType && state && peeked?.purpose !== 'LOGIN') {
      const relayed = await oauthCallbackRelay.deliver({ identityType, code, state })

      if (relayed) {
        pendingOAuthAuthorization.take(identityType, state)
        markCompletedInOpener()
        window.close()
        return
      }
    }

    const pending = identityType && state
      ? pendingOAuthAuthorization.take(identityType, state)
      : null

    // 1. 平台或 state 与发起时不一致：回调来自别的标签页、已经处理过或地址被改过，不提交授权码
    if (!identityType || !state || !pending) {
      toast.error(t('auth.oauth.stateMismatch'))
      await (authStore.isLoggedIn
        ? replaceTo('/')
        : backToLogin(null))
      return
    }

    // 2. 用户在平台上取消授权或平台报错时没有授权码
    if (!code) {
      toast.error(t('auth.oauth.denied', { platform: platform.value }))
      await (pending.purpose === 'BIND'
        ? backAfterBind(pending)
        : backToLogin(pending.redirect))
      return
    }

    // 3. 按发起时的用途登录或绑定
    if (pending.purpose === 'BIND')
      await completeBind(identityType, pending, code, state)
    else
      await completeLogin(identityType, pending, code, state)
  }

  onMounted(() => {
    void handleCallback()
  })

  return { platform, completedInOpener, closeWindow }
}
