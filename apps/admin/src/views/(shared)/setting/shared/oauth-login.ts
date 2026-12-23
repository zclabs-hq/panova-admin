import type { LoginIdentitySettingResult, OAuthIdentityType, OAuthLoginSettingResult } from '@panova/framework/service/api'
import { ROUTE_PATH } from '@panova/framework/constants'
import { z } from 'zod'

/** 登录身份策略中保存扫码平台配置的字段 */
export type OAuthLoginField = keyof Pick<LoginIdentitySettingResult, 'wecomLogin' | 'feishuLogin' | 'dingtalkLogin' | 'wechatLogin'>

/** 扫码平台开启后填写的字段 */
export type OAuthCredentialKey = keyof Omit<OAuthLoginSettingResult, 'enabled'>

/** 扫码平台各字段的校验错误，没有错误的字段不出现 */
export type OAuthCredentialErrors = Partial<Record<OAuthCredentialKey, string>>

/** 扫码平台配置的字段结构，校验规则在 form/schema.ts 追加 */
export const oauthLoginSettingSchema = z.object({
  enabled: z.boolean(),
  redirectUri: z.string().nullable(),
  appId: z.string().nullable(),
  agentId: z.string().nullable(),
  appSecret: z.string().nullable(),
}) satisfies z.ZodType<OAuthLoginSettingResult>

/** 每个扫码平台对应的策略字段，字段名与后端一致 */
export const OAUTH_LOGIN_FIELDS = Object.freeze({
  WECOM: 'wecomLogin',
  FEISHU: 'feishuLogin',
  DINGTALK: 'dingtalkLogin',
  WECHAT: 'wechatLogin',
}) satisfies Readonly<Record<OAuthIdentityType, OAuthLoginField>>

/** 设置接口用这个掩码表示应用密钥已保存，提交掩码时后端沿用原密钥 */
export const OAUTH_SECRET_MASK = '***'

/** 回调地址的长度上限，与后端校验一致 */
export const OAUTH_REDIRECT_URI_MAX_LENGTH = 500

/**
 * 回调地址必须以此路径结尾，前端回调页按平台段区分平台
 *
 * @param provider 插件标识
 * @returns 回调路径，例如 /auth/callback/feishu
 */
export function getOAuthCallbackPath(provider: string): string {
  return `${ROUTE_PATH.OAUTH_CALLBACK}/${provider}`
}

/**
 * 按当前访问地址生成默认回调地址，管理员通常在正式域名下配置，直接可用
 *
 * @param provider 插件标识
 * @param origin 当前页面的源，例如 https://admin.example.com
 * @param base 前端部署的基础路径，例如 /admin/
 * @returns 默认回调地址
 */
export function buildDefaultRedirectUri(provider: string, origin: string, base: string): string {
  return `${origin}${base.replace(/\/+$/, '')}${getOAuthCallbackPath(provider)}`
}

/**
 * 回调地址是否指向本平台的回调页，规则与后端一致：带主机名的 http 或 https 地址，
 * 不带用户信息、查询参数和片段，路径以回调路径结尾
 *
 * @param redirectUri 回调地址
 * @param provider 插件标识
 * @returns 符合要求时为 true
 */
export function matchOAuthRedirectUri(redirectUri: string, provider: string): boolean {
  if (!/^https?:\/\//i.test(redirectUri) || !URL.canParse(redirectUri)) {
    return false
  }

  const url = new URL(redirectUri)

  return (url.protocol === 'https:' || url.protocol === 'http:')
    && url.hostname.length > 0
    && url.username.length === 0
    && url.password.length === 0
    && !redirectUri.includes('?')
    && !redirectUri.includes('#')
    && url.pathname.endsWith(getOAuthCallbackPath(provider))
}
