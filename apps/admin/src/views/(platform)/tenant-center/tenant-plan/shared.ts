import type { TenantPlanCreateParams, TenantPlanResult } from '@panova/framework/service/api'
import { completePlanQuotas } from '@panova/framework/components/tenant-quota'
import { COMMON_STATUS } from '@panova/framework/enums'
import { z } from 'zod'

/** 新建套餐默认的有效天数 */
export const DEFAULT_PLAN_DAYS = 365

/** 套餐表单字段，有效天数为 null 表示长期 */
export const tenantPlanFormSchema = z.object({
  name: z.string(),
  code: z.string(),
  description: z.string(),
  menuIds: z.array(z.string()),
  quotas: z.record(z.string(), z.number()),
  defaultDays: z.number().nullable(),
  graceDays: z.number(),
  sort: z.number(),
  status: z.number(),
})
export type TenantPlanFormValues = z.infer<typeof tenantPlanFormSchema>

/** 新建套餐的默认值 */
export function defaultTenantPlanForm(): TenantPlanFormValues {
  return {
    name: '',
    code: '',
    description: '',
    menuIds: [],
    quotas: completePlanQuotas({}),
    defaultDays: DEFAULT_PLAN_DAYS,
    graceDays: 7,
    sort: 0,
    status: COMMON_STATUS.ENABLED,
  }
}

/**
 * 从最新套餐详情生成编辑表单值
 * @param row 当前记录
 */
export function pickTenantPlanForm(row: TenantPlanResult): TenantPlanFormValues {
  return {
    name: row.name,
    code: row.code,
    description: row.description ?? '',
    menuIds: [...row.menuIds],
    quotas: completePlanQuotas(row.quotas),
    defaultDays: typeof row.defaultDays === 'number'
      ? row.defaultDays
      : null,
    graceDays: row.graceDays,
    sort: row.sort,
    status: row.status,
  }
}

/**
 * 构造套餐写入参数
 * @param value 表单值，菜单已在提交前整理
 */
export function buildTenantPlanParams(value: TenantPlanFormValues): TenantPlanCreateParams {
  return {
    name: value.name.trim(),
    code: value.code.trim(),
    description: value.description.trim(),
    menuIds: value.menuIds,
    quotas: completePlanQuotas(value.quotas),
    defaultDays: value.defaultDays ?? undefined,
    graceDays: value.graceDays,
    sort: value.sort,
    status: value.status,
  }
}
