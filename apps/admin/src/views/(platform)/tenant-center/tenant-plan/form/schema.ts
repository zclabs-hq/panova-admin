import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { z } from 'zod'
import { tenantPlanFormSchema } from '../shared'

/** 套餐表单校验 */
export function useTenantPlanSchema() {
  const { t } = useI18n()

  const { shape } = tenantPlanFormSchema

  return computed(() => tenantPlanFormSchema.extend({
    name: shape.name.trim().min(1, t('form.required')).max(64),
    code: shape.code.trim().regex(/^[\w-]{1,64}$/, t('tenantPlan.codeInvalid')),
    quotas: z.record(z.string(), z.number().int(t('tenantQuota.amountInvalid')).min(-1, t('tenantQuota.amountInvalid'))),
    defaultDays: z.number().int(t('tenantPlan.daysInvalid')).min(1, t('tenantPlan.daysInvalid')).nullable(),
    graceDays: shape.graceDays.int().min(0).max(3650),
    sort: shape.sort.int(),
  }))
}
