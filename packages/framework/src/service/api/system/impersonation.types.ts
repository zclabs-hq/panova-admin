import type { ImpersonationStatus } from '@panova/framework/enums'
import type { BaseVO, PageParams } from '@panova/framework/service/types'

/** 一条代入操作记录 */
export interface ImpersonationSessionResult extends BaseVO {
  sessionId?: string
  actorUserId?: string
  actorAccount?: string
  actorRealName?: Nullable<string>
  targetUserId?: string
  targetAccount?: string
  targetRealName?: Nullable<string>
  targetTenantId?: string
  targetTenantName?: string
  reason?: string
  status?: ImpersonationStatus
  startedAt?: string
  endedAt?: Nullable<string>
  expiredAt?: string
  endReason?: Nullable<string>
  clientIp?: string
  clientRegion?: string
}

/** 平台管理员代入租户用户身份时提交的参数 */
export type ImpersonationStartParams = Required<Pick<ImpersonationSessionResult, 'targetTenantId' | 'targetUserId' | 'reason'>>

/** 切换为租户用户后，后端返回的短期登录凭证 */
export type ImpersonationTokenResult = Required<Pick<
  ImpersonationSessionResult,
  'sessionId' | 'expiredAt' | 'targetAccount' | 'targetTenantName' | 'reason'
>> & {
  accessToken: string
  tokenName: string
  /** 发起人没有登记真实姓名时为空 */
  actorRealName: Nullable<string>
  /** 目标用户没有登记真实姓名时为空 */
  targetRealName: Nullable<string>
}

/** 刷新页面后查询当前进行中代入会话的返回值，与后端 SysImpersonationCurrentVO 对应，只含顶部提示条展示所需字段 */
export interface ImpersonationCurrentResult {
  sessionId: string
  actorUserId: string
  /** 发起人没有登记真实姓名时为空 */
  actorRealName: Nullable<string>
  targetUserId: string
  targetAccount: string
  /** 目标用户没有登记真实姓名时为空 */
  targetRealName: Nullable<string>
  targetTenantId: string
  targetTenantName: string
  reason: string
  expiredAt: string
}

/** 分页查询代入操作记录时使用的参数 */
export type ImpersonationPageParams = Pick<ImpersonationSessionResult, 'actorUserId' | 'targetUserId' | 'targetTenantId' | 'status'> & PageParams

/** 顶部提示条使用的当前代入会话信息，避免其他状态变化后显示错误的操作身份；进入代入时由凭证和发起参数生成，刷新后用当前会话覆盖 */
export type ImpersonationSession = Omit<ImpersonationCurrentResult, 'actorUserId'>
