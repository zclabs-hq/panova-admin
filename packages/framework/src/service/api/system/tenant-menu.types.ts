import type { CommonStatus } from '@panova/framework/enums'
import type { PageParams, PageResult } from '@panova/framework/service/types'

/** 租户菜单接口返回的数据 */
export interface TenantMenuResult {
  id: string
  tenantId: string
  menuId: string
  displayName?: string
  iconOverride?: string
  sortOverride?: number
  visible: CommonStatus
  /** 平台菜单默认值；仅作为菜单树子对象返回 */
  defaultName?: string
  defaultIcon?: string
  defaultSort?: number
  defaultVisible?: CommonStatus
  version: number
}

/** 租户菜单分页结果 */
export interface TenantMenuPageResult extends PageResult<TenantMenuResult> {
  /** 租户版本号；未按租户筛选时为空，指定租户即使无记录也会返回 */
  tenantVersion?: Nullable<number>
}

/** 租户菜单分页查询参数 */
export type TenantMenuPageParams = Partial<Pick<TenantMenuResult, 'tenantId' | 'menuId' | 'visible'>> & PageParams

/**
 * 租户菜单开通参数；`menuIds` 是完整目标列表，后端会整体覆盖
 * 漏传的菜单项会被取消开通；`version` 为当前租户版本号
 */
export type TenantMenuActivateParams = Pick<TenantMenuResult, 'tenantId'> & {
  menuIds: string[]
  version?: Nullable<number>
}

/** 租户菜单覆盖参数，含关系 ID 与版本号 */
export type TenantMenuOverrideParams = Pick<TenantMenuResult, 'menuId' | 'displayName' | 'iconOverride' | 'sortOverride' | 'visible' | 'id' | 'version'>
