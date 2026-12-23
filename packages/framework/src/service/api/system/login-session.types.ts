import type { LoginDevice, LoginSessionStatus, WORKSPACE_TYPE } from '@panova/framework/enums'
import type { BaseVO, PageParams } from '@panova/framework/service/types'

/** 登录设备筛选值：空字符串表示全部 */
export type LoginDeviceSearchValue = '' | LoginDevice

/** 登录会话状态筛选值：空字符串表示全部 */
export type LoginSessionStatusSearchValue = '' | `${LoginSessionStatus}`

/** 登录会话行（和后端 `SysLoginSessionVO` 字段一一对应） */
export interface LoginSessionResult extends BaseVO {
  userId: string
  /** 会话归属人的登录账号，由后端根据关联用户补充 */
  account?: Nullable<string>
  /** 会话归属人真实姓名 */
  realName?: Nullable<string>
  /** 会话归属人昵称 */
  nickname?: Nullable<string>
  tenantId?: Nullable<string>
  tenantUserId?: Nullable<string>
  contextType: WORKSPACE_TYPE
  loginDevice: LoginDevice
  clientIp?: Nullable<string>
  clientRegion?: Nullable<string>
  userAgent?: Nullable<string>
  status: LoginSessionStatus
  lastActiveAt?: Nullable<string>
  expiredAt?: Nullable<string>
  revokedAt?: Nullable<string>
  revokeReason?: Nullable<string>
  /** 是否为本次请求所用令牌对应的会话，由后端按令牌哈希标记 */
  current?: boolean
}

/** 登录会话搜索参数 */
export type LoginSessionSearchParams = Partial<Pick<LoginSessionResult, 'userId'>> & {
  /** 归属人关键字：账号 / 真实姓名 / 昵称模糊匹配 */
  keyword?: string
  loginDevice?: LoginDeviceSearchValue
  status?: LoginSessionStatusSearchValue
}

/** 登录会话分页参数 */
export type LoginSessionPageParams = LoginSessionSearchParams & PageParams
