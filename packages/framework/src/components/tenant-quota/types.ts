import type { TenantQuotaType } from '@panova/framework/enums'

/** 额度的编辑方式 */
export type TenantQuotaMode = 'inherit' | 'unlimited' | 'limited'

/** 一个可配置的配额项目 */
export interface TenantQuotaField {
  code: TenantQuotaType
  labelKey: string
  /** 人数、次数的单位；存储额度按字节换算，不设单位 */
  unitKey?: string
}
