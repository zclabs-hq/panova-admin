import type { I18nFn } from '@panova/framework/locales'
import type { ContactIdentityType, OAuthIdentityType } from '@panova/framework/service/api/system/auth.types'
import type { Component } from 'vue'
import { Mail, MessagesSquare, Send, Smartphone, Zap } from '@lucide/vue'
import { EMPTY_VALUE_PLACEHOLDER } from '@panova/utils/display'
import { isOneOf } from '@panova/utils/value'
import { IDENTITY_TYPE } from '../generated'

/** 邮箱和手机号的图标，个人中心的登录方式列表和验证弹窗共用 */
export const CONTACT_IDENTITY_ICONS: Readonly<Record<ContactIdentityType, Component>> = Object.freeze({
  [IDENTITY_TYPE.EMAIL]: Mail,
  [IDENTITY_TYPE.PHONE]: Smartphone,
})

/** 扫码登录平台，按登录页图标行从左到右排列 */
export const OAUTH_IDENTITY_TYPES: readonly OAuthIdentityType[] = Object.freeze([
  IDENTITY_TYPE.WECOM,
  IDENTITY_TYPE.FEISHU,
  IDENTITY_TYPE.DINGTALK,
  IDENTITY_TYPE.WECHAT,
])

interface OAuthPlatformMeta {
  labelKey: string
  icon: Component
}

/** 扫码平台的名称和图标；图标用通用图形示意，不使用平台商标 */
const OAUTH_PLATFORM_META: Record<OAuthIdentityType, OAuthPlatformMeta> = {
  [IDENTITY_TYPE.WECOM]: { labelKey: 'auth.oauth.platform.WECOM', icon: MessagesSquare },
  [IDENTITY_TYPE.FEISHU]: { labelKey: 'auth.oauth.platform.FEISHU', icon: Send },
  [IDENTITY_TYPE.DINGTALK]: { labelKey: 'auth.oauth.platform.DINGTALK', icon: Zap },
  [IDENTITY_TYPE.WECHAT]: { labelKey: 'auth.oauth.platform.WECHAT', icon: MessagesSquare },
}

/**
 * 读取扫码平台的名称和图标
 * @param identityType 扫码平台类型
 */
export function getOAuthPlatformMeta(identityType: OAuthIdentityType): OAuthPlatformMeta {
  return OAUTH_PLATFORM_META[identityType]
}

/**
 * 判断取值是否为扫码登录平台，登录方式、路由参数等原始值都可以传入
 * @param value 待判断的原始值
 */
export function isOAuthIdentityType(value: unknown): value is OAuthIdentityType {
  return isOneOf(OAUTH_IDENTITY_TYPES, value)
}

/**
 * 扫码平台的名称，未知值原样显示，空值显示占位符
 * @param value 待展示的平台类型
 * @param t 当前语言的翻译函数
 */
export function getOAuthPlatformLabel(value: Nullish<string>, t: I18nFn): string {
  if (value == null || value === '') {
    return EMPTY_VALUE_PLACEHOLDER
  }
  return isOAuthIdentityType(value)
    ? t(OAUTH_PLATFORM_META[value].labelKey)
    : value
}
