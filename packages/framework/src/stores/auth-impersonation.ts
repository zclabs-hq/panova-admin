import type {
  ImpersonationSession,
  ImpersonationStartParams,
  ImpersonationTokenResult,
} from '@panova/framework/service/api'
import type { Ref } from 'vue'
import { authSessionStorage } from '@panova/framework/lib/auth-session-storage'
import { rememberedRefreshToken } from '@panova/framework/lib/remembered-session'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { createImpersonationSession } from './auth-session'

/** 认证模块中身份代入与管理员凭证恢复的参数 */
interface UseAuthImpersonationOptions {
  /** 当前访问令牌 */
  token: Ref<Nullable<string>>
  /** 当前刷新令牌 */
  refreshToken: Ref<Nullable<string>>
  /** 当前代入会话记录 */
  impersonation: Ref<Nullable<ImpersonationSession>>
  /** 暂存的管理员访问令牌 */
  adminToken: Ref<Nullable<string>>
  /** 暂存的管理员刷新令牌 */
  adminRefreshToken: Ref<Nullable<string>>
  /** 开始切换身份时挂起页面并作废旧请求 */
  beginIdentityTransition: () => void
  /** 切换凭证前清理旧路由、菜单和查询缓存 */
  prepareAuthReload: () => void
}

/**
 * 管理平台管理员代入租户用户时的凭证暂存、恢复与会话状态
 *
 * @param options 会话令牌引用与身份切换回调
 * @returns 代入状态计算属性及进入、恢复与清理方法
 */
export function useAuthImpersonation(options: UseAuthImpersonationOptions) {
  const { t } = useI18n()

  /** 是否暂存了管理员凭证，即存在可恢复的代入前登录态 */
  const hasImpersonationAdminToken = computed(() => !!options.adminToken.value)

  /** 是否正处于身份代入状态 */
  const isImpersonating = computed(() => hasImpersonationAdminToken.value && !!options.token.value)

  /** 清空代入会话及暂存的管理员凭证 */
  function clearImpersonationState() {
    options.impersonation.value = null
    options.adminToken.value = null
    options.adminRefreshToken.value = null
  }

  /**
   * 代入租户用户身份：先保存管理员凭证，代入身份不保存 `refreshToken`
   * 进入代入属于身份切换，清除记住的刷新令牌；结束代入后管理员会话不再记住
   *
   * @param result 接口返回的代入会话和短期凭证
   * @param params 用户选择的租户、目标用户和代入原因
   */
  function enterImpersonation(result: ImpersonationTokenResult, params: ImpersonationStartParams) {
    // 已经切换身份时不能再次切换
    // 否则会把租户用户凭证误存成管理员凭证，导致管理员登录丢失
    if (options.adminToken.value) {
      throw new Error(t('shell.impersonation.alreadyActive'))
    }

    if (!options.token.value) {
      throw new Error(t('shell.impersonation.adminTokenRequired'))
    }

    options.beginIdentityTransition()
    rememberedRefreshToken.clear()
    authSessionStorage.runSilent(() => {
      options.adminToken.value = options.token.value
      options.adminRefreshToken.value = options.refreshToken.value
      options.token.value = result.accessToken
      options.refreshToken.value = null
      options.impersonation.value = createImpersonationSession(result, params)
    })
    options.prepareAuthReload()
    authSessionStorage.notifyIdentityReplaced()
  }

  /**
   * 恢复管理员凭证；返回 `false` 表示浏览器中已没有可恢复的管理员凭证
   *
   * @returns 恢复成功返回 true；没有可用的管理员凭证时返回 false
   */
  function restoreAdminSession() {
    if (!options.adminToken.value) {
      clearImpersonationState()
      return false
    }

    options.beginIdentityTransition()
    authSessionStorage.runSilent(() => {
      options.token.value = options.adminToken.value
      options.refreshToken.value = options.adminRefreshToken.value
      clearImpersonationState()
    })
    options.prepareAuthReload()
    authSessionStorage.notifyIdentityReplaced()
    return true
  }

  /**
   * 更新当前代入会话信息，供恢复流程和页面展示使用
   *
   * @param session 当前代入会话的操作人、目标用户、租户和到期信息
   */
  function setImpersonationSession(session: ImpersonationSession) {
    options.impersonation.value = session
  }

  return {
    hasImpersonationAdminToken,
    isImpersonating,
    clearImpersonationState,
    enterImpersonation,
    restoreAdminSession,
    setImpersonationSession,
  }
}
