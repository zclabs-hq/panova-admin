import type { IdentityType, TenantInvitationStatus } from '@panova/framework/enums'
import type { PageParams } from '@panova/framework/service/types'

/** 租户邀请结果，供租户工作区的发出记录和个人中心的收到记录使用 */
export interface TenantInvitationResult {
  id: string
  tenantId: string
  /** 发出邀请的租户名称，展示在个人中心 */
  tenantName?: string
  /** 受邀人用户 ID，仅个人中心收到的邀请返回 */
  inviteeUserId?: string
  /** 受邀人的脱敏展示标识，展示在租户工作区 */
  inviteeAccount?: string
  /** 受邀者的显示名 */
  inviteeName?: string
  inviterUserId: string
  /** 邀请人的显示名 */
  inviterName?: string
  /** 邀请状态，对应 `tenant_invitation_status` 字典 */
  status: TenantInvitationStatus
  /** 邀请的有效截止时间 */
  expireAt?: string
  /** 接受、拒绝、撤销或标记过期的时间 */
  handledAt?: string
  createdAt?: string
}

/** 查询已发出邀请的分页参数，可按状态筛选，请求层补入 `tenantId` */
export type TenantInvitationSearchParams = PageParams & {
  tenantId?: string
  status?: TenantInvitationStatus | ''
}

/** 个人中心“我的邀请”分页查询参数，无额外筛选 */
export type MyInvitationSearchParams = PageParams

/** 邀请只支持登录账号和已验证的联系方式，不按扫码平台账号查找 */
export type TenantInvitationIdentityType = Extract<IdentityType, 'ACCOUNT' | 'PHONE' | 'EMAIL'>

/** 租户管理员按选定的登录方式提交邀请 */
export interface TenantInvitationCreateParams {
  /** 查找方式，区分纯数字登录账号和手机号 */
  identityType: TenantInvitationIdentityType
  /** 要匹配的登录账号、手机号或邮箱 */
  identifier: string
}
