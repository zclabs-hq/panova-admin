import type { FileFormat } from '@panova/framework/enums'
import type { IdentityType, ImpersonationSession, OAuthPendingAuthorization } from '@panova/framework/service/api'
import { appEnv } from '@panova/framework/config/env'
import { IDENTITY_TYPE } from '@panova/framework/enums'

/** 框架内置存储 key 名称与值类型的维护位置，插件可扩展 StorageContract */
export interface StorageContract {
  locale: App.AppLocale
  login_policy_agreed: boolean
  login_method: IdentityType
  oauth_pending: Nullable<OAuthPendingAuthorization>
  multi_tab: unknown
  token: Nullable<string>
  refresh_token: Nullable<string>
  impersonation: Nullable<ImpersonationSession>
  impersonation_admin_token: Nullable<string>
  impersonation_admin_refresh_token: Nullable<string>
  remembered_refresh_token: Nullable<string>
  export_preferred_formats: Record<string, FileFormat>
}

/** 密码到期提醒关闭记录的存储键，后缀为用户 ID */
type PasswordExpiryReminderStorageKey = `pwd-expiry-remind-dismissed:${string}`
/** 所有合法存储键的名称 */
export type StorageKeyName = keyof StorageContract | PasswordExpiryReminderStorageKey

/** 根据 key 名称取得对应值类型 */
export type StorageValue<TKey extends StorageKeyName> =
  TKey extends keyof StorageContract
    ? StorageContract[TKey]
    : TKey extends PasswordExpiryReminderStorageKey
      ? boolean
      : never

/** 逻辑 key、实际浏览器键名和默认值保持同一类型关系 */
export interface StorageKey<TKey extends StorageKeyName> {
  /** StorageContract 中登记的逻辑 key */
  readonly key: TKey
  /** 添加环境前缀后的实际浏览器键名 */
  readonly name: string
  readonly fallback: StorageValue<TKey>
}

/** 当前部署的存储命名空间，避免同域多应用共用登录状态 */
const STORAGE_PREFIX = appEnv.VITE_APP_STORAGE_PREFIX

/**
 * 定义受 StorageKeyName 限制且带环境前缀的存储项
 *
 * @param name 不含部署前缀的存储项名称
 * @param fallback 存储缺失或无法读取时的默认值
 */
export function defineStorageKey<TKey extends StorageKeyName>(
  name: TKey,
  fallback: StorageValue<TKey>,
): StorageKey<TKey> {
  const storageName = STORAGE_PREFIX
    ? `${STORAGE_PREFIX}_${name}`
    : name

  const key: StorageKey<TKey> = {
    key: name,
    name: storageName,
    fallback,
  }

  return Object.freeze(key)
}

/** 需要通过 BroadcastChannel 跨标签同步的 sessionStorage key */
const SYNCED_AUTH_SESSION_KEY = Object.freeze({
  /** 当前访问令牌 */
  TOKEN: defineStorageKey('token', null),
  /** 当前刷新令牌 */
  REFRESH_TOKEN: defineStorageKey('refresh_token', null),
  /** 当前代入身份的展示快照 */
  IMPERSONATION: defineStorageKey('impersonation', null),
  /** 代入前管理员访问令牌 */
  ADMIN_TOKEN: defineStorageKey('impersonation_admin_token', null),
  /** 代入前管理员刷新令牌 */
  ADMIN_REFRESH_TOKEN: defineStorageKey('impersonation_admin_refresh_token', null),
})

/** 框架内置的 localStorage 和 sessionStorage key，插件键由各自插件定义 */
export const STORAGE_KEY = Object.freeze({
  /** 登录前使用的界面语言 */
  LOCALE: defineStorageKey('locale', 'zh-CN'),
  /** 登录页是否已同意服务条款和隐私政策 */
  LOGIN_POLICY_AGREED: defineStorageKey('login_policy_agreed', false),
  /** 登录页上次登录成功使用的方式，再次进入时默认打开 */
  LOGIN_METHOD: defineStorageKey('login_method', IDENTITY_TYPE.ACCOUNT),
  /** 发起扫码后等待平台回调的授权记录，保存在 sessionStorage，回调时读取并删除 */
  OAUTH_PENDING: defineStorageKey('oauth_pending', null),
  /** 带用户、工作区和租户归属的多标签快照 */
  MULTI_TAB: defineStorageKey('multi_tab', null),
  /** 勾选“记住我”后保存在 localStorage 的刷新令牌，不参与跨标签同步 */
  REMEMBERED_REFRESH_TOKEN: defineStorageKey('remembered_refresh_token', null),
  /** 快速导出弹层记录每个业务模板上次选用的格式，保存在 localStorage */
  EXPORT_PREFERRED_FORMATS: defineStorageKey('export_preferred_formats', {}),
  ...SYNCED_AUTH_SESSION_KEY,
  /**
   * 当前标签页中按用户记录密码临期提醒是否已关闭
   * @param userId 当前登录用户 ID，用于隔离密码到期提醒
   */
  PASSWORD_EXPIRY_REMINDER_DISMISSED(userId: string): StorageKey<PasswordExpiryReminderStorageKey> {
    const name: PasswordExpiryReminderStorageKey = `pwd-expiry-remind-dismissed:${userId}`

    return defineStorageKey(name, false)
  },
})

/** authSessionStorage 使用的跨标签同步键，取自上方认证会话配置 */
export const SYNCED_AUTH_SESSION_KEYS = Object.freeze(Object.values(SYNCED_AUTH_SESSION_KEY))
