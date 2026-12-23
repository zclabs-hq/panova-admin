import type { IdentityStatus, UserGender } from '@panova/framework/enums'
import type { IdentityType } from './setting.types'

/** 可选时区；id 是地区时区标识，例如 Asia/Shanghai；名称和偏移只用于展示 */
export interface TimeZoneOptionResult {
  /** 地区时区标识 */
  id: string
  /** 当前语言下的时区名称 */
  name: string
  /** 此刻的偏移，例如 +08:00 */
  offset: string
}

/** 当前用户资料更新参数；邮箱和手机号在账号安全里验证后绑定，不随资料保存 */
export interface CurrentUserProfileUpdateParams {
  nickname?: string
  realName?: string
  gender?: UserGender
  /** 账号版本号 */
  version: number
}

/**
 * 当前用户密码更新参数（明文，API 层会在上送前对三个字段统一 SHA-256 哈希）
 */
export interface CurrentUserPasswordUpdateParams {
  /** 当前密码 */
  oldPassword: string
  /** 新密码 */
  newPassword: string
  /** 确认新密码 */
  confirmPassword: string
}

/** 一种登录方式的状态；邮箱和手机号只返回掩码，完整地址另行查询，扫码平台返回平台账号昵称 */
export interface IdentityStatusResult {
  /** 登录方式 */
  identityType: IdentityType
  /** 验证状态；账号固定为已验证 */
  status: IdentityStatus
  /** 账号原样返回，邮箱和手机号为掩码，扫码平台为平台账号昵称；未绑定时为空 */
  maskedValue: Nullable<string>
  /** 完成验证或绑定的时间 */
  verifiedAt: Nullable<string>
  /** 账号方式最近一次修改密码的时间，其余为空 */
  credentialUpdatedAt: Nullable<string>
}

/** 当前用户自己的完整邮箱或手机号 */
export interface IdentityValueResult {
  /** 邮箱或手机号 */
  identityType: IdentityType
  /** 完整地址；未绑定时为空 */
  value: Nullable<string>
}

/**
 * 验证身份参数：账号方式填当前密码，邮箱或手机号方式填验证码
 * 密码是明文，API 层上送前做 SHA-256 哈希，与修改密码一致
 */
export interface StepUpParams {
  /** 验证方式 */
  identityType: IdentityType
  /** 当前密码 */
  password?: string
  /** 6 位验证码 */
  code?: string
}

/** 验证身份后签发的令牌，有效期内可以连续绑定、换绑和解绑 */
export interface StepUpResult {
  /** 身份验证令牌 */
  stepUpToken: string
  /** 剩余有效秒数 */
  expiresInSeconds: number
}

/** 验证码发送结果 */
export interface VerifyCodeSendResult {
  /** 掩码后的接收地址 */
  maskedTarget: string
  /** 多少秒后可以重新发送 */
  resendSeconds: number
  /** 验证码有效分钟数 */
  ttlMinutes: number
}

/** 向新地址发送绑定验证码的参数 */
export interface IdentityCodeSendParams {
  /** 身份验证令牌 */
  stepUpToken: string
  /** 要绑定的邮箱或手机号 */
  target: string
}

/** 绑定或换绑邮箱、手机号的参数 */
export interface IdentityBindParams extends IdentityCodeSendParams {
  /** 发到新地址的 6 位验证码 */
  code: string
}

/** 扫码绑定第三方账号的参数，取自平台回调 */
export interface IdentityOAuthBindParams {
  /** 平台回调带回的授权码 */
  code: string
  /** 发起绑定时签发的 state */
  state: string
}

/** 当前用户的手写签名；未保存签名时 fileId 和 updatedAt 为空，仍返回账号版本号 */
export interface MySignatureResult {
  /** 签名图片的文件 ID，同意审批时作为签名提交；未设置时为 null */
  fileId: Nullable<string>
  /** 最近一次保存签名的时间；未设置时为 null */
  updatedAt: Nullable<string>
  /** 账号版本号 */
  version: number
}
