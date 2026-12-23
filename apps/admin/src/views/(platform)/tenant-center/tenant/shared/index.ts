import type { CommonStatus, TenantStatus } from '@panova/framework/enums'
import type {
  TenantCreateParams,
  TenantResult,
  TenantUpdateParams,
  TenantUserRow,
} from '@panova/framework/service/api'
import { DAY_MS } from '@panova/framework/constants'
import { isEnabled, ROLE_CODE, TENANT_STATUS, toCommonStatus } from '@panova/framework/enums'
import { dayjs, DEFAULT_DATE_FORMAT } from '@panova/framework/lib/dayjs'
import { BUSINESS_DATE_ZONE } from '@panova/framework/lib/time-zone'
import { withVersion } from '@panova/framework/lib/version'
import { getUserDisplayName } from '@panova/utils/display'
import { getKeys } from '@panova/utils/object'
import { toOptionalText } from '@panova/utils/value'
import { pick } from 'es-toolkit'
import { z } from 'zod'

/** 租户控制台的页签 */
export type TenantTab = 'overview' | 'resources' | 'module' | 'user' | 'impersonation'

/** 租户新增、编辑表单的字段结构 */
export const tenantFormSchema = z.object({
  name: z.string(),
  fullName: z.string(),
  code: z.string(),
  description: z.string(),
  ownerUserId: z.string(),
  planId: z.string(),
  expiredDate: z.string(),
  fileStorageCode: z.string(),
})

/** 租户表单值 */
export type TenantFormValue = z.infer<typeof tenantFormSchema>

/** 租户表单的默认值 */
const defaultTenantFormValue: TenantFormValue = {
  name: '',
  fullName: '',
  code: '',
  description: '',
  ownerUserId: '',
  planId: '',
  expiredDate: '',
  fileStorageCode: '',
}

/** 生成编辑表单值时读取的租户字段 */
const tenantFormKeys = getKeys(defaultTenantFormValue)

/** 租户详情按概况、资源、菜单、成员和代入排序的页签 */
export const TENANT_TABS: TenantTab[] = [
  'overview',
  'resources',
  'module',
  'user',
  'impersonation',
]

/**
 * 确认弹窗显示的成员名称：按用户展示名取值，姓名、昵称、账号都为空时显示用户 ID
 *
 * @param row 租户成员行
 * @returns 成员展示名
 */
export function getMemberName(row: TenantUserRow): string {
  return getUserDisplayName(row) || row.userId
}

/**
 * 将后端角色编码映射到租户详情页文案 key，未知角色交给调用处原样展示
 *
 * @param roleCode 后端角色编码
 * @returns 已收录返回文案 key，未收录返回 null
 */
export function getTenantRoleLabelKey(roleCode: string): Nullable<string> {
  if (roleCode === ROLE_CODE.TENANT_ADMIN)
    return 'page.system.tenant.roles.tenantAdmin'

  if (roleCode === ROLE_CODE.PLATFORM_ADMIN)
    return 'page.system.tenant.roles.platformAdmin'

  if (roleCode === ROLE_CODE.COMMON_USER)
    return 'page.system.tenant.roles.commonUser'

  return null
}

/** 到期预警窗口：距到期不足 30 天时，在租户列表里给出提醒 */
const TENANT_EXPIRY_WARN_DAYS = 30

/**
 * 计算距到期日还剩多少天；按上海的今天和到期日的公历差计算，不随查看者所在时区变化
 * 到期日当天算 0 天，已过期为负数
 *
 * @param expiredDate 租户到期日，YYYY-MM-DD
 * @returns 剩余天数；没填或不是日期时返回 null
 */
function getTenantExpiryDays(expiredDate?: Nullable<string>): Nullable<number> {
  const value = expiredDate?.trim().slice(0, 10)

  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return null

  const today = dayjs().tz(BUSINESS_DATE_ZONE).format(DEFAULT_DATE_FORMAT)

  const [year, month, day] = value.split('-').map(Number)

  const [todayYear, todayMonth, todayDay] = today.split('-').map(Number)

  return Math.round((Date.UTC(year, month - 1, day) - Date.UTC(todayYear, todayMonth - 1, todayDay)) / DAY_MS)
}

/** 到期提示的文案和剩余天数；expired 为 true 表示已经过期 */
export interface TenantExpiryHint {
  labelKey: string
  days: number
  expired: boolean
}

/**
 * 到期提示：已过期、今日到期或预警窗口内的剩余天数，其余情况不提示
 *
 * @param expiredDate 租户到期日，YYYY-MM-DD
 * @returns 需要提示时返回文案 key 与天数，否则返回 null
 */
export function getTenantExpiryHint(expiredDate?: Nullable<string>): Nullable<TenantExpiryHint> {
  const days = getTenantExpiryDays(expiredDate)

  if (days === null || days > TENANT_EXPIRY_WARN_DAYS)
    return null

  if (days < 0)
    return { labelKey: 'page.system.tenant.expired', days, expired: true }

  if (days === 0)
    return { labelKey: 'page.system.tenant.expiringToday', days, expired: false }

  return { labelKey: 'page.system.tenant.expiringSoon', days, expired: false }
}

/**
 * 新建租户表单默认值，每次返回新对象，避免多个表单共享同一引用
 *
 * @returns 空白的租户表单值
 */
export function defaultTenantForm(): TenantFormValue {
  return { ...defaultTenantFormValue }
}

/**
 * 编辑弹窗只返回表单需要的字段，可选字段缺失时补为空值
 *
 * @param row 待编辑的租户行
 * @returns 编辑表单的初始值
 */
export function pickTenantForm(row: TenantResult): TenantFormValue {
  return {
    ...defaultTenantFormValue,
    ...pick(row, tenantFormKeys),
    expiredDate: row.expiredDate ?? '',
    fileStorageCode: row.fileStorageCode ?? '',
  }
}

/**
 * 可选项未填写时不传递，避免将空字符串作为租户资料提交给后端
 *
 * @param value 新建表单当前值
 * @returns 租户开通接口的请求参数
 */
export function buildTenantCreateParams(value: TenantFormValue): TenantCreateParams {
  const code = toOptionalText(value.code)

  const description = toOptionalText(value.description)

  const expiredDate = toOptionalText(value.expiredDate)

  // 非空时才提交，未选择时使用平台默认存储
  const fileStorageCode = toOptionalText(value.fileStorageCode)

  return {
    name: value.name,
    fullName: value.fullName,
    ...(code
      ? { code }
      : {}),
    ownerUserId: value.ownerUserId,
    ...(description
      ? { description }
      : {}),
    planId: value.planId,
    ...(expiredDate
      ? { expiredDate }
      : {}),
    ...(fileStorageCode
      ? { fileStorageCode }
      : {}),
  }
}

/**
 * 租户开通后不能改编码和初始管理员，所以编辑时不会把这两个字段传回去
 *
 * @param value 编辑表单当前值
 * @param row 编辑前的租户行，用于携带乐观锁版本号
 * @returns 租户更新接口的请求参数
 */
export function buildTenantUpdateParams(
  value: TenantFormValue,
  row: TenantResult,
): TenantUpdateParams {
  const description = toOptionalText(value.description)

  const expiredDate = toOptionalText(value.expiredDate)

  return {
    ...withVersion(row),
    name: value.name,
    fullName: value.fullName,
    // 始终提交文件存储，空字符串表示恢复使用平台默认存储
    fileStorageCode: value.fileStorageCode.trim(),
    ...(description
      ? { description }
      : {}),
    planId: value.planId,
    ...(expiredDate
      ? { expiredDate }
      : {}),
  }
}

/**
 * 归档是一次性操作，归档后不能再启用或停用
 *
 * @param row 租户行
 * @returns 已归档返回 true
 */
export function isTenantArchived(row: Nullish<TenantResult>): boolean {
  return row?.status === TENANT_STATUS.ARCHIVED
}

/**
 * 只有启用和禁用可以互相切换；归档状态不进入普通启停流程
 *
 * @param status 租户状态码
 * @returns 属于可启停状态时返回 true
 */
export function isTenantToggleStatus(status: TenantStatus): boolean {
  return status === TENANT_STATUS.DISABLED || status === TENANT_STATUS.ACTIVE
}

/**
 * 通用启停流程只处理 0/1 状态，租户的禁用、启用先转换成通用启停状态
 *
 * @param status 租户的禁用或启用状态
 * @returns 对应的通用启停状态
 */
export function toToggleStatus(status: TenantStatus): CommonStatus {
  return toCommonStatus(status === TENANT_STATUS.ACTIVE)
}

/**
 * 把通用启停流程给出的目标状态转换回租户状态，用于提交租户状态接口
 *
 * @param status 通用启停状态
 * @returns 租户的禁用或启用状态
 */
export function toTenantStatus(status: CommonStatus): TenantStatus {
  return isEnabled(status)
    ? TENANT_STATUS.ACTIVE
    : TENANT_STATUS.DISABLED
}
