import type { OAuthAuthorizeResult, OAuthIdentityType, OAuthLoginParams } from '@panova/framework/service/api'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { pendingOAuthAuthorization } from '@panova/framework/lib/oauth-authorization'
import { fetchOAuthAuthorize } from '@panova/framework/service/api'
import { BizError } from '@panova/framework/service/request-error'
import { toast } from '@panova/ui/lib/toast'
import { useRaceGuard } from '@panova/utils/composables/useRaceGuard'
import { useIntervalFn, useNow } from '@vueuse/core'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { parseLoginRedirect } from '../shared'

/** 二维码比 state 早半分钟到期，留出扫码确认和回调的时间 */
const EXPIRY_MARGIN_MS = 30_000

/**
 * 管理扫码授权参数与页面内回调，每次获取新 state，切换平台或刷新时旧 state 作废
 *
 * @param submit 在页面内收到授权码后提交登录；失败时返回 false
 * @returns 当前授权参数、加载和到期状态，以及获取、跳转和提交的方法
 */
export function useLoginOAuth(submit: (identityType: OAuthIdentityType, params: OAuthLoginParams) => Promise<boolean>) {
  const { t } = useI18n()

  const { router } = useNavigation()

  /** 连续切换平台时只采用最后一次获取的结果 */
  const guard = useRaceGuard()

  /** 当前展示的授权参数 */
  const authorization = ref<Nullable<OAuthAuthorizeResult>>(null)

  /** 获取失败的原因，成功或重新获取时清空 */
  const errorMessage = ref('')

  /** 授权参数到期的时间戳 */
  const expiresAt = ref(0)

  /** 每五秒推进一次，用于判断二维码是否到期 */
  const now = useNow({
    scheduler: update => useIntervalFn(update, 5000),
  })

  /** 二维码是否已到期，到期后需要刷新 */
  const expired = computed(() => authorization.value != null && now.value.getTime() >= expiresAt.value)

  /**
   * 获取新的授权参数并保存待回调记录，之前的二维码作废
   *
   * @param identityType 扫码平台
   */
  async function load(identityType: OAuthIdentityType) {
    // 1. 清空当前二维码和错误，连续切换平台时只采用最新请求的结果
    authorization.value = null
    errorMessage.value = ''
    await guard.run(async (isStale) => {
      try {
        // 2. 获取授权参数，切换平台后返回的旧请求不更新页面或回调记录
        const result = await fetchOAuthAuthorize(identityType)

        if (isStale())
          return

        // 3. 保存回调核对信息，再显示二维码；到期时间扣除扫码和回调的预留时间
        pendingOAuthAuthorization.save({
          identityType,
          state: result.state,
          loginDevice: result.loginDevice,
          purpose: 'LOGIN',
          rememberMe: false,
          redirect: parseLoginRedirect(router.options.history.state),
          returnTo: null,
        })
        authorization.value = result
        expiresAt.value = Date.now() + result.expiresInSeconds * 1000 - EXPIRY_MARGIN_MS
      }
      catch (error) {
        if (!isStale()) {
          errorMessage.value = error instanceof BizError
            ? error.message
            : t('auth.oauth.loadFailed')
        }
      }
    })
  }

  /**
   * 展示某个平台的二维码；已有同一平台且未到期的授权参数时直接复用
   *
   * @param identityType 扫码平台
   */
  function ensure(identityType: OAuthIdentityType) {
    if (authorization.value?.identityType === identityType && !expired.value)
      return
    void load(identityType)
  }

  /** 离开扫码方式时丢弃当前二维码，再次进入时重新获取 */
  function reset() {
    guard.invalidate()
    authorization.value = null
    errorMessage.value = ''
  }

  /**
   * 同步当前授权的“记住我”选择，供微信组件自行跳转后的回调读取
   *
   * @param rememberMe 当前的“记住我”勾选
   */
  function syncRememberMe(rememberMe: boolean) {
    if (authorization.value)
      pendingOAuthAuthorization.updateRememberMe(authorization.value.state, rememberMe)
  }

  /**
   * 离开登录页前往平台：保存当前的“记住我”勾选，平台跳回回调页后按它登录
   *
   * @param url 平台授权页或扫码确认后的跳转地址
   * @param rememberMe 当前的“记住我”勾选
   */
  function leave(url: string, rememberMe: boolean) {
    syncRememberMe(rememberMe)
    window.location.assign(url)
  }

  /**
   * 二维码组件在页面内收到授权码后提交登录；state 与发起时不一致或登录失败时换一张新的二维码
   *
   * @param code 平台签发的授权码
   * @param state 平台带回的 state
   * @param rememberMe 当前的“记住我”勾选
   */
  async function complete(code: string, state: string, rememberMe: boolean) {
    const current = authorization.value

    if (!current)
      return

    // 发起时保存的待回调记录，读取后删除
    const pending = pendingOAuthAuthorization.take(current.identityType, state)

    authorization.value = null
    if (!pending) {
      toast.error(t('auth.oauth.stateMismatch'))
      void load(current.identityType)
      return
    }
    if (!await submit(current.identityType, {
      code,
      state,
      rememberMe,
      loginDevice: pending.loginDevice,
    })) {
      void load(current.identityType)
    }
  }

  return {
    authorization,
    loading: guard.loading,
    errorMessage,
    expired,
    load,
    ensure,
    reset,
    syncRememberMe,
    leave,
    complete,
  }
}

export type UseLoginOAuthReturn = ReturnType<typeof useLoginOAuth>
