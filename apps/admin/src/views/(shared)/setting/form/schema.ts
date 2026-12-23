import type { OAuthIdentityType } from '@panova/framework/service/api'
import { IDENTITY_TYPE } from '@panova/framework/enums'
import { requiredText, VALIDATION_PATTERN } from '@panova/framework/lib/form'
import { toOAuthProviderSegment } from '@panova/framework/lib/oauth-authorization'
import { t } from '@panova/framework/locales'
import { z } from 'zod'
import { matchOAuthRedirectUri, oauthLoginSettingSchema } from '../shared/oauth-login'
import { isIpRange } from '../shared/setting-form'

// 保存前补充必填、格式和跨字段校验，数字范围由控件限制，文案按当前语言生成

/**
 * 一个扫码平台的校验：以开关区分，关闭时不检查，开启后回调地址和凭据都必须填写，企业微信还要 AgentId
 *
 * @param type 扫码平台
 * @param loginDevice 发起登录的端类型
 * @returns 平台配置的校验 schema
 */
function buildOAuthLoginSchema(type: OAuthIdentityType, loginDevice: 'WEB' | 'MOBILE_APP' | 'MINI_PROGRAM' = 'WEB') {
  const provider = toOAuthProviderSegment(type)

  const { shape } = oauthLoginSettingSchema

  return z.discriminatedUnion('enabled', [
    oauthLoginSettingSchema.extend({
      enabled: z.literal(false),
    }),
    oauthLoginSettingSchema.extend({
      enabled: z.literal(true),
      redirectUri: loginDevice === 'WEB'
        ? requiredText().refine(uri => matchOAuthRedirectUri(uri, provider), {
            message: t('form.invalid'),
          })
        : shape.redirectUri,
      appId: requiredText(),
      agentId: type === IDENTITY_TYPE.WECOM
        ? requiredText()
        : shape.agentId,
      appSecret: requiredText(),
    }),
  ])
}

/**
 * 系统外观：系统名称必填，显示版权信息时版权文案也必填
 *
 * @returns 系统外观的校验 schema
 */
export function buildSystemAppearanceSchema() {
  const base = z.object({
    systemTitle: requiredText(),
  })

  return z.discriminatedUnion('showCopyright', [
    base.extend({
      showCopyright: z.literal(false),
    }),
    base.extend({
      showCopyright: z.literal(true),
      copyrightText: requiredText(),
    }),
  ])
}

/**
 * 密码策略：设置了有效期时，到期提醒天数不能超过有效期，有效期为 0 表示永不过期
 *
 * @returns 密码策略的校验 schema
 */
export function buildPasswordSettingSchema() {
  return z.object({
    expireDays: z.number(),
    expireRemindDays: z.number(),
  })
    .refine(value => value.expireDays === 0 || value.expireRemindDays <= value.expireDays, {
      path: ['expireRemindDays'],
      message: t('page.system.setting.validation.remindOverExpire'),
    })
}

/**
 * 登录身份策略：只检查扫码平台配置，其他字段都是开关
 *
 * @returns 登录身份策略的校验 schema
 */
export function buildLoginIdentitySettingSchema() {
  return z.object({
    wecomLogin: buildOAuthLoginSchema(IDENTITY_TYPE.WECOM),
    feishuLogin: buildOAuthLoginSchema(IDENTITY_TYPE.FEISHU),
    dingtalkLogin: buildOAuthLoginSchema(IDENTITY_TYPE.DINGTALK),
    wechatLogin: z.object({
      web: buildOAuthLoginSchema(IDENTITY_TYPE.WECHAT),
      mobileApp: buildOAuthLoginSchema(IDENTITY_TYPE.WECHAT, 'MOBILE_APP'),
      miniProgram: buildOAuthLoginSchema(IDENTITY_TYPE.WECHAT, 'MINI_PROGRAM'),
    }),
  })
}

/**
 * 登录会话策略：各端同时在线数填 -1 表示不限，0 没有意义
 *
 * @returns 登录会话策略的校验 schema
 */
export function buildLoginSessionSettingSchema() {
  const maxSessions = z.number().refine(value => value !== 0, {
    message: t('page.system.setting.validation.sessionZero'),
  })

  return z.object({
    webMaxSessions: maxSessions,
    mobileAppMaxSessions: maxSessions,
    miniProgramMaxSessions: maxSessions,
    pdaAppMaxSessions: maxSessions,
  })
}

/**
 * 登录失败锁定：最长锁定时长不能小于单次锁定时长
 *
 * @returns 登录失败锁定的校验 schema
 */
export function buildLoginLockSettingSchema() {
  return z.object({
    lockMinutes: z.number(),
    maxLockMinutes: z.number(),
  })
    .refine(value => value.maxLockMinutes >= value.lockMinutes, {
      path: ['maxLockMinutes'],
      message: t('page.system.setting.validation.maxLockBelowLock'),
    })
}

/** 白名单和黑名单使用相同的地址格式，按当前语言生成必填和格式错误提示 */
function ipAddressRules() {
  return z.array(z.object({
    address: requiredText().refine(isIpRange, {
      message: t('form.invalid'),
    }),
  }))
}

/**
 * IP 黑名单：每条规则都要填写地址，地址是单个 IP 或网段；重复和封禁自己的检查需要服务端的当前 IP，留给后端
 *
 * @returns IP 黑名单的校验 schema
 */
export function buildIpBlockSettingSchema() {
  return z.object({
    rules: ipAddressRules(),
  })
}

/**
 * 文件上传：至少保留一个允许的扩展名
 *
 * @returns 文件上传的校验 schema
 */
export function buildFileUploadSettingSchema() {
  return z.object({
    allowedExtensions: z.array(z.string()).min(1, t('form.required')),
  })
}

/**
 * 消息与邮件：访问地址可以不填，填写时须为不带查询参数的 http 或 https 地址
 *
 * @returns 消息与邮件的校验 schema
 */
export function buildMessageSettingSchema() {
  return z.object({
    tenantExpiryReminderDays: z.array(z.number().int().min(0).max(365)).max(30).nullish(),
    accessUrl: z.string().trim().refine(url => url.length === 0 || VALIDATION_PATTERN.HTTP_URL.test(url), {
      message: t('form.invalid'),
    }),
  })
}

/**
 * IP 白名单：每条规则均须填写有效的 IP 或 CIDR 网段，开启白名单时至少保留一条规则
 *
 * @returns IP 白名单的校验 schema
 */
export function buildIpAllowSettingSchema() {
  return z.object({
    enabled: z.boolean(),
    rules: ipAddressRules(),
  })
    .refine(value => !value.enabled || value.rules.length > 0, {
      path: ['rules'],
      message: t('page.system.setting.panels.ipAllow.rulesRequired'),
    })
}
