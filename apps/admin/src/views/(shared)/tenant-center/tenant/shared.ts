import type { TenantResult } from '@panova/framework/service/api'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'

/** 交给 OptionSelect 的租户选项，附带完整租户记录供三列渲染 */
export interface TenantSelectOption extends SelectOption {
  tenant: TenantResult
}
