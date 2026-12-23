import type { I18nFn } from '@panova/framework/locales'
import type { TenantQuotaValues } from '@panova/framework/service/api'
import type { TenantQuotaField, TenantQuotaMode } from '../types'
import { TENANT_QUOTA_TYPE } from '@panova/framework/enums'
import { formatFileSize } from '@panova/utils/file'

/** 配额 -1 表示不限 */
export const UNLIMITED_QUOTA = -1

/** 存储额度的显示单位与字节倍率 */
export const STORAGE_UNITS: Readonly<Record<'GiB' | 'MiB', number>> = Object.freeze({
  GiB: 1024 ** 3,
  MiB: 1024 ** 2,
})

/** 已接入计量的配额项目 */
export const TENANT_QUOTA_FIELDS: readonly TenantQuotaField[] = Object.freeze([
  { code: TENANT_QUOTA_TYPE.MEMBER_COUNT, labelKey: 'tenantQuota.member', unitKey: 'tenantQuota.people' },
  { code: TENANT_QUOTA_TYPE.FILE_STORAGE_BYTES, labelKey: 'tenantQuota.storage' },
  { code: TENANT_QUOTA_TYPE.SMS_MONTHLY, labelKey: 'tenantQuota.sms', unitKey: 'tenantQuota.times' },
  { code: TENANT_QUOTA_TYPE.EMAIL_MONTHLY, labelKey: 'tenantQuota.email', unitKey: 'tenantQuota.times' },
])

/**
 * 按编码查找配额项目
 * @param code 配额编码
 */
export function findQuotaField(code: string): TenantQuotaField | undefined {
  return TENANT_QUOTA_FIELDS.find(field => field.code === code)
}

/**
 * 租户未设置某项额度时继承套餐，套餐也未设置时不限额；0 表示没有额度
 * @param values 配额配置
 * @param code 配额编码
 * @param inheritable 是否允许继承套餐
 */
export function quotaMode(values: TenantQuotaValues, code: string, inheritable: boolean): TenantQuotaMode {
  if (!Object.hasOwn(values, code))
    return inheritable ? 'inherit' : 'unlimited'
  return values[code] === UNLIMITED_QUOTA
    ? 'unlimited'
    : 'limited'
}

/**
 * 显示额度或用量，带单位；-1 显示为不限
 * @param t 国际化翻译函数
 * @param code 配额编码
 * @param value 额度或用量
 */
export function formatTenantQuota(t: I18nFn, code: string, value: number): string {
  if (value === UNLIMITED_QUOTA)
    return t('tenantQuota.unlimited')
  if (code === TENANT_QUOTA_TYPE.FILE_STORAGE_BYTES)
    return formatFileSize(value, { standard: 'iec' })

  const unitKey = findQuotaField(code)?.unitKey

  return unitKey
    ? `${value.toLocaleString()} ${t(unitKey)}`
    : value.toLocaleString()
}

/**
 * 套餐保存全部项目，未设置的写为不限
 * @param values 表单中的配额值
 */
export function completePlanQuotas(values: TenantQuotaValues): TenantQuotaValues {
  return Object.fromEntries(TENANT_QUOTA_FIELDS.map(field => [field.code, values[field.code] ?? UNLIMITED_QUOTA]))
}
