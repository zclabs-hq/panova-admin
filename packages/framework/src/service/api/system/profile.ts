import type { LoginDevice } from '@panova/framework/enums'
import type { FetchRequestContext } from '@panova/framework/service/types'
import type { DataTableLayoutSnapshot } from '@panova/framework/types/table-layout'
import type { OAuthAuthorizeResult, OAuthIdentityType } from './auth.types'
import type {
  CurrentUserPasswordUpdateParams,
  CurrentUserProfileUpdateParams,
  IdentityBindParams,
  IdentityCodeSendParams,
  IdentityOAuthBindParams,
  IdentityStatusResult,
  IdentityValueResult,
  MySignatureResult,
  StepUpParams,
  StepUpResult,
  TimeZoneOptionResult,
  VerifyCodeSendResult,
} from './profile.types'
import type { IdentityType, UserPreferenceSettingResult } from './setting.types'
import type {
  UserTableViewCreateParams,
  UserTableViewUpdateParams,
} from './table-filter.types'
import type { TableLayoutResult } from './table.types'
import type { SysUserResult } from './user.types'
import { http } from '@panova/framework/service/request'
import { sha256 } from '@panova/utils/crypto'

/**
 * 更新当前登录用户资料
 * @param data 本次提交的个人资料字段
 */
export function fetchUpdateCurrentUserProfile(data: CurrentUserProfileUpdateParams) {
  return http.put<SysUserResult>('/sys/user/me/profile', data)
}

/**
 * 哈希密码字段后修改当前登录用户密码
 * @param data 用户输入的旧密码、新密码及确认密码
 */
export async function fetchUpdateCurrentUserPassword(data: CurrentUserPasswordUpdateParams) {
  const [oldPassword, newPassword, confirmPassword] = await Promise.all([
    sha256(data.oldPassword),
    sha256(data.newPassword),
    sha256(data.confirmPassword),
  ])

  return http.put<null>('/sys/user/me/password', { oldPassword, newPassword, confirmPassword })
}

/** 查询当前用户账号、邮箱和手机号的验证状态 */
export function fetchCurrentUserIdentities() {
  return http.get<IdentityStatusResult[]>('/sys/user/me/identities')
}

/**
 * 查询当前用户自己的完整邮箱或手机号，用于核对地址
 * @param identityType 邮箱或手机号
 */
export function fetchCurrentUserIdentityValue(identityType: IdentityType) {
  return http.get<IdentityValueResult>(`/sys/user/me/identities/${identityType}/value`)
}

/**
 * 向当前用户已验证的邮箱或手机号发送身份验证码
 * @param identityType 已验证的邮箱或手机号
 */
export function fetchSendStepUpCode(identityType: IdentityType) {
  return http.post<VerifyCodeSendResult>('/sys/user/me/step-up/code', { identityType })
}

/**
 * 验证身份，换取绑定、换绑和解绑用的身份验证令牌；密码先哈希再上送
 * @param data 验证方式和密码或验证码
 */
export async function fetchStepUp(data: StepUpParams) {
  const password = data.password
    ? await sha256(data.password)
    : undefined

  return http.post<StepUpResult>('/sys/user/me/step-up', { identityType: data.identityType, password, code: data.code })
}

/**
 * 向要绑定的新邮箱或手机号发送验证码
 * @param identityType 邮箱或手机号
 * @param data 身份验证令牌和新地址
 */
export function fetchSendIdentityBindCode(identityType: IdentityType, data: IdentityCodeSendParams) {
  return http.post<VerifyCodeSendResult>(`/sys/user/me/identities/${identityType}/code`, data)
}

/**
 * 校验验证码后绑定或换绑邮箱、手机号；换绑时后端会通知原地址
 * @param identityType 邮箱或手机号
 * @param data 身份验证令牌、新地址和验证码
 */
export function fetchBindIdentity(identityType: IdentityType, data: IdentityBindParams) {
  return http.put<IdentityStatusResult>(`/sys/user/me/identities/${identityType}`, data)
}

/**
 * 获取绑定第三方账号的授权参数；state 记录当前用户和会话，只能由本人完成绑定
 * @param identityType 扫码平台
 * @param stepUpToken 身份验证令牌
 * @param loginDevice 发起登录的端类型
 */
export function fetchIdentityOAuthAuthorize(identityType: OAuthIdentityType, stepUpToken: string, loginDevice: LoginDevice = 'WEB') {
  return http.post<OAuthAuthorizeResult>(`/sys/user/me/identities/${identityType}/authorize`, { stepUpToken, loginDevice })
}

/**
 * 用平台回调带回的授权码绑定第三方账号；该平台账号已绑定其他用户时拒绝
 * @param identityType 扫码平台
 * @param data 授权码和 state
 */
export function fetchBindOAuthIdentity(identityType: OAuthIdentityType, data: IdentityOAuthBindParams) {
  return http.put<IdentityStatusResult>(`/sys/user/me/identities/${identityType}/oauth`, data)
}

/**
 * 解绑邮箱、手机号或第三方账号；邮箱和手机号解绑后后端会通知原地址
 * @param identityType 邮箱、手机号或扫码平台
 * @param stepUpToken 身份验证令牌
 */
export function fetchUnbindIdentity(identityType: IdentityType, stepUpToken: string) {
  return http.delete<null>(`/sys/user/me/identities/${identityType}`, {
    data: { stepUpToken },
  })
}

/**
 * 查询当前用户可以保存的时区
 *
 * @param context 可选请求上下文，用于取消旧的时区查询
 * @returns 时区选项
 */
export function fetchCurrentUserTimeZoneOptions(context?: FetchRequestContext) {
  return http.get<TimeZoneOptionResult[]>('/sys/user/me/time-zones', undefined, { signal: context?.signal })
}

/**
 * 保存当前用户本次变更的界面偏好
 * @param data 本次修改的偏好字段，未提交项保持原值
 */
export function fetchUpdateCurrentUserPreferences(data: Partial<App.AppSettings>) {
  return http.put<UserPreferenceSettingResult>('/sys/user/me/preferences', data)
}

/** 清空个人界面偏好并恢复继承值 */
export function fetchResetCurrentUserPreferences() {
  return http.delete<UserPreferenceSettingResult>('/sys/user/me/preferences')
}

/**
 * 查询当前用户的手写签名，未设置签名时 fileId 和 updatedAt 为空，仍返回账号版本号
 * @param context 请求上下文
 */
export function fetchMySignature(context?: FetchRequestContext) {
  return http.get<MySignatureResult>('/sys/user/me/signature', undefined, { signal: context?.signal })
}

/**
 * 读取当前用户的签名图片
 * @param context 请求上下文
 */
export function fetchMySignatureImage(context?: FetchRequestContext) {
  return http.blob('/sys/user/me/signature/image', { signal: context?.signal })
}

/**
 * 保存新写的签名，旧签名仍留给已办理的审批记录
 * @param file 透明底 PNG 图片
 * @param version 当前账号版本号
 */
export function fetchMySignatureSave(file: Blob, version?: number) {
  const form = new FormData()

  form.append('file', file, 'signature.png')
  if (version != null)
    form.append('version', String(version))
  return http.post<MySignatureResult>('/sys/user/me/signature', form, {
    headers: { 'Content-Type': undefined },
  })
}

/**
 * 删除当前用户的签名，已办理的审批记录仍显示原签名
 * @param version 当前账号版本号
 */
export function fetchMySignatureRemove(version?: number) {
  return http.delete<MySignatureResult>('/sys/user/me/signature', {
    data: { version },
  })
}

/**
 * 保存当前用户指定表格的完整列布局
 * @param tableKey 目标表格的稳定身份标识
 * @param version 当前已确认的布局版本号；首次新增传 `null`
 * @param layout 需要持久化的完整列布局快照
 * @param context 可选请求上下文，用于取消旧布局请求
 */
export function fetchSaveTableLayout(
  tableKey: string,
  version: Nullable<number>,
  layout: DataTableLayoutSnapshot,
  context?: FetchRequestContext,
) {
  const { columnOrder, columnSizing, columnVisibility } = layout

  return http.put<TableLayoutResult>(
    '/sys/user/me/table-layouts',
    {
      tableKey,
      version,
      columnOrder,
      columnSizing,
      columnVisibility,
    },
    { signal: context?.signal },
  )
}

/**
 * 清空当前用户指定表格的列布局
 * @param tableKey 需要恢复默认布局的表格身份
 * @param version 当前已确认的布局版本号
 * @param context 可选请求上下文
 */
export function fetchResetTableLayout(tableKey: string, version: number, context?: FetchRequestContext) {
  return http.delete<Nullable<TableLayoutResult>>(
    '/sys/user/me/table-layouts',
    {
      data: { tableKey, version },
      signal: context?.signal,
    },
  )
}

/**
 * 保存当前表格的筛选与排序快照
 * @param data 表格标识、视图名称、筛选和排序快照
 */
export function fetchUserTableViewCreate(data: UserTableViewCreateParams) {
  return http.post<string>('/sys/user/me/table-views', data)
}

/**
 * 覆盖已有的个人表格视图
 * @param id 需要覆盖的个人视图 ID
 * @param data 本次保存的视图名称与筛选排序快照
 */
export function fetchUserTableViewUpdate(id: string, data: UserTableViewUpdateParams) {
  return http.put(`/sys/user/me/table-views/${id}`, data)
}

/**
 * 删除个人表格视图
 * @param id 需要删除的个人视图 ID
 * @param version 视图乐观锁版本号
 */
export function fetchUserTableViewDelete(id: string, version: number) {
  return http.delete(`/sys/user/me/table-views/${id}`, {
    data: { version },
  })
}

/**
 * 把指定个人视图设为当前表格的默认视图
 * @param id 需要设为默认的个人视图 ID
 */
export function fetchUserTableViewDefault(id: string) {
  return http.put(`/sys/user/me/table-views/${id}/default`)
}
