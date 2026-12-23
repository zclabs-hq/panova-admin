import type { TenantStatus } from '@panova/framework/enums'
import type { BaseVO, PageParams } from '@panova/framework/service/types'
import type { TenantQuotaValues, TenantUsageResult } from './tenant-plan.types'

/** 租户状态筛选值：空字符串表示全部 */
export type TenantStatusSearchValue = '' | `${TenantStatus}`

/** 租户接口返回的数据，字段与后端 `SysTenantVO` 一一对应 */
export interface TenantResult extends BaseVO {
  name: string
  fullName: string
  code: string
  description?: string
  status: TenantStatus
  ownerUserId: string
  planId: string
  planName: string
  graceDays: number
  quotaOverrides: TenantQuotaValues
  /** 详情附带各项配额与用量，列表不返回 */
  usage?: Nullable<TenantUsageResult[]>
  expiredDate?: Nullable<string>
  /** 新文件使用的存储标识，为空时使用平台默认存储 */
  fileStorageCode?: Nullable<string>
}

/** 租户列表查询参数 */
export type TenantSearchParams = Partial<Pick<TenantResult, 'name' | 'code'>> & {
  status?: TenantStatusSearchValue
  order?: string
}

/** 租户分页查询参数 */
export type TenantPageParams = TenantSearchParams & PageParams

/** 租户创建参数：创建后端只返回新租户 ID */
export type TenantCreateParams = Pick<
  TenantResult,
  'name' | 'fullName' | 'description' | 'ownerUserId' | 'planId' | 'expiredDate'
> & {
  /** 租户编码，省略时由后端生成 */
  code?: TenantResult['code']
  /** 新文件使用的存储标识，不传时使用平台默认存储 */
  fileStorageCode?: string
}

/** 租户更新参数：code 不可改，必须带版本号 */
export type TenantUpdateParams = Pick<TenantResult, 'id' | 'name' | 'fullName' | 'description' | 'planId' | 'expiredDate'> & {
  version: number
  /** 新文件使用的存储标识；空字符串表示恢复使用平台默认存储 */
  fileStorageCode: string
}

/** 租户状态更新参数：归档为不可逆操作，必须携带版本号；普通启停不传版本 */
export type TenantStatusParams = Pick<TenantResult, 'status'> & {
  version?: number
}

/** 租户详情中附带的简要管理员信息 */
export interface TenantAggregateAdminResult {
  userId: string
  account: string
  realName: string
  roleCode: string
  lastLoginTime: Nullable<string>
}

/** 租户详情，包括租户资料、活跃成员数和所有者 */
export interface TenantAggregateResult {
  tenant: TenantResult
  memberCount: number
  admin: Nullable<TenantAggregateAdminResult>
}
