import type { CommonStatus, TenantQuotaType } from '@panova/framework/enums'
import type { BaseVO, PageParams } from '@panova/framework/service/types'

/** 配额配置，缺少项目表示继承；负一不限，零无额度 */
export type TenantQuotaValues = Record<string, number>

/** 套餐详情，对应 SysTenantPlanVO */
export interface TenantPlanResult extends BaseVO {
  code: string
  name: string
  description?: string
  menuIds: string[]
  quotas: TenantQuotaValues
  defaultDays?: number
  graceDays: number
  sort: number
  status: CommonStatus
}

/** 套餐搜索参数 */
export type TenantPlanSearchParams = Partial<Pick<TenantPlanResult, 'name' | 'code' | 'status'>>

/** 套餐分页查询参数 */
export type TenantPlanPageParams = TenantPlanSearchParams & PageParams

/** 新建套餐参数 */
export type TenantPlanCreateParams = Omit<TenantPlanResult, keyof BaseVO>

/** 更新套餐参数 */
export type TenantPlanUpdateParams = TenantPlanCreateParams & Pick<TenantPlanResult, 'id' | 'version'>

/** 一项配额用量，对应 SysTenantUsageVO */
export interface TenantUsageResult {
  code: TenantQuotaType
  period: string
  planLimit: number
  limit: number
  overridden: boolean
  used: number
}

/** 按套餐重置菜单的预览，对应 SysTenantPlanMenuPreviewVO */
export interface TenantPlanMenuPreviewResult {
  planId: string
  planName: string
  tenantVersion: number
  planVersion: number
  menuIds: string[]
  addedIds: string[]
  removedIds: string[]
}

/** 按套餐重置租户菜单参数 */
export type TenantPlanMenuResetParams = Pick<TenantPlanMenuPreviewResult, 'planId'> & {
  expectedMenuIds: string[]
} & Pick<TenantPlanMenuPreviewResult, 'tenantVersion' | 'planVersion'>

/** 随用户上下文返回的当前租户订阅状态，对应 SysTenantSubscriptionStatusVO */
export interface TenantSubscriptionStatusResult {
  expiredDate?: Nullable<string>
  graceUntil?: Nullable<string>
  expiring: boolean
  grace: boolean
  expired: boolean
}
