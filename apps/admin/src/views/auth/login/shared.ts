import type { LoginDevice } from '@panova/framework/enums'
import type { I18nFn } from '@panova/framework/locales'
import type { OAuthIdentityType } from '@panova/framework/service/api'
import { isOAuthIdentityType, LOGIN_DEVICE } from '@panova/framework/enums'
import { BizError } from '@panova/framework/service/request-error'
import { isOneOf } from '@panova/utils/value'
import { z } from 'zod'

/** 扫码平台取值 */
const oauthIdentityTypeSchema = z.custom<OAuthIdentityType>(isOAuthIdentityType)

/** 经路由 state 传递的后续扫码登录结果，登录页读取时校验结构 */
const oauthLoginHandoffSchema = z.object({
  /** 扫码的平台 */
  identityType: oauthIdentityTypeSchema,
  /** 发起扫码时的“记住我”勾选 */
  rememberMe: z.boolean(),
  /** 后续凭据登录和租户选择沿用发起端 */
  loginDevice: z.custom<LoginDevice>(value => isOneOf(Object.values(LOGIN_DEVICE), value)),
  /** 扫码登录的结果 */
  outcome: z.discriminatedUnion('status', [
    z.object({
      status: z.literal('tenant-selection'),
      preAuthToken: z.string(),
      tenantOptions: z.array(z.object({
        tenantId: z.string(),
        tenantName: z.string(),
      })),
    }),
    z.object({
      status: z.literal('binding'),
      bindToken: z.string(),
      identityType: oauthIdentityTypeSchema,
      displayName: z.string().nullable(),
    }),
  ]),
})

/** 回调页交给登录页继续处理的扫码登录结果 */
export type OAuthLoginHandoff = z.infer<typeof oauthLoginHandoffSchema>

/** 路由 state 中保存扫码登录结果的字段名 */
export const OAUTH_LOGIN_HANDOFF_STATE_KEY = 'oauthHandoff'

/**
 * 读取路由 state 中的扫码登录结果
 *
 * @param state 当前浏览历史的 state
 * @returns 扫码登录结果，没有或结构不符时为 null
 */
export function parseOAuthLoginHandoff(state: Record<string, unknown>): Nullable<OAuthLoginHandoff> {
  const parsed = oauthLoginHandoffSchema.safeParse(state[OAUTH_LOGIN_HANDOFF_STATE_KEY])

  return parsed.success ? parsed.data : null
}

/**
 * 读取路由 state 中登录前想去的地址
 *
 * @param state 当前浏览历史的 state
 * @returns 登录前想去的地址，没有或类型不对时为 null
 */
export function parseLoginRedirect(state: Record<string, unknown>): Nullable<string> {
  const redirect = state.redirect

  return typeof redirect === 'string'
    ? redirect
    : null
}

/**
 * 登录失败的提示：业务错误显示后端文案，其余异常统一给通用的登录失败提示，不泄露内部细节
 *
 * @param error 登录过程中捕获到的异常
 * @param t 翻译函数
 * @returns 提示文案
 */
export function getLoginErrorMessage(error: unknown, t: I18nFn): string {
  return error instanceof BizError
    ? error.message
    : t('auth.loginFailed')
}
