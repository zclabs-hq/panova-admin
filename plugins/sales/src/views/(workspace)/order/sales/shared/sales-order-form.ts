import type { BusinessAttachmentType } from '@panova/framework/components/business-file'
import type { IndexedTableFieldPermissions } from '@panova/framework/mechanisms/field-permission'
import type { TableCustomFieldResult } from '@panova/framework/service/api'
import type { SalesOrderCreateParams, SalesOrderResult, SalesOrderUpdateParams } from '#/service/api'
import { withVersion } from '@panova/framework/lib/version'
import { withRequiredBooleanDefaults } from '@panova/framework/mechanisms/custom-fields'
import { isCustomFieldEditable, isFieldEditable } from '@panova/framework/mechanisms/field-permission'
import { getKeys } from '@panova/utils/object'
import { isPresent } from '@panova/utils/value'
import { isNil, isNotNil, pick } from 'es-toolkit'
import { z } from 'zod'

/** 销售订单附件的业务模块与类型，与后端 SalesFileTypes.ORDER 一致 */
export const SALES_ORDER_ATTACHMENT = { module: 'sales', type: 'order' } satisfies BusinessAttachmentType

/** 销售订单新增和编辑共用的字段约束；单据号由编码规则生成，不在表单中 */
export const salesOrderFormSchema = z.object({
  orgId: z.string(),
  deptId: z.string(),
  billType: z.string(),
  amount: z.number(),
  remark: z.string(),
  extFields: z.record(z.string(), z.unknown()),
})

/** 销售订单表单字段 */
export type SalesOrderFormValues = z.infer<typeof salesOrderFormSchema>

/** 不含用户归属的空表单，编辑回显也以此补缺字段 */
const defaultSalesOrderForm: SalesOrderFormValues = {
  orgId: '',
  deptId: '',
  billType: '',
  amount: 0,
  remark: '',
  extFields: {},
}

/** 从订单响应中挑选可编辑字段，避免把只读值带入表单 */
const salesOrderFormKeys = getKeys(defaultSalesOrderForm)

/**
 * 判断自定义字段值是否视为未填写；数字 `0` 与布尔 `false` 均属于有效值
 *
 * @param value 表单或行数据中的原始值
 * @returns 未填写时返回 true
 */
function isEmptyExtValue(value: unknown): boolean {
  return typeof value === 'string'
    ? value.trim() === ''
    : !isPresent(value)
}

/**
 * 新增默认值：组织、部门取当前用户主部门，仅对可编辑的必填布尔字段补齐默认值
 *
 * @param primaryDept 当前用户主部门；没有主部门时为 null
 * @param primaryDept.id 主部门 ID
 * @param primaryDept.orgId 主部门所属组织 ID
 * @param customFieldDefs 当前可见的自定义字段定义
 * @param fieldPermissions 当前表格生效的字段权限索引
 * @returns 表单初始值
 */
export function createDefaultSalesOrderForm(
  primaryDept: { id: string, orgId: string } | null,
  customFieldDefs: readonly TableCustomFieldResult[] = [],
  fieldPermissions?: IndexedTableFieldPermissions,
): SalesOrderFormValues {
  return {
    ...defaultSalesOrderForm,
    orgId: primaryDept?.orgId ?? '',
    deptId: primaryDept?.id ?? '',
    extFields: withRequiredBooleanDefaults(undefined, customFieldDefs, fieldPermissions),
  }
}

/**
 * 编辑回显，仅对可编辑的必填布尔字段补齐默认值
 *
 * @param row 当前行
 * @param customFieldDefs 当前可见的自定义字段定义
 * @param fieldPermissions 当前表格生效的字段权限索引
 * @returns 表单值
 */
export function pickSalesOrderForm(
  row: SalesOrderResult,
  customFieldDefs: readonly TableCustomFieldResult[] = [],
  fieldPermissions?: IndexedTableFieldPermissions,
): SalesOrderFormValues {
  const parsedAmount = isNil(row.amount)
    ? 0
    : Number(row.amount)

  return {
    ...defaultSalesOrderForm,
    ...pick(row, salesOrderFormKeys),
    billType: row.billType ?? '',
    amount: Number.isFinite(parsedAmount)
      ? parsedAmount
      : 0,
    remark: row.remark ?? '',
    extFields: withRequiredBooleanDefaults(row.extFields, customFieldDefs, fieldPermissions),
  }
}

/**
 * 生成新增参数，仅提交可编辑的受控字段与自定义字段；保留 `0`、`false` 和高精度小数文本
 *
 * @param value 表单值
 * @param fieldPermissions 当前表格生效的字段权限索引
 * @param customFieldDefs 当前可见的自定义字段定义
 * @returns 新增入参
 */
export function buildSalesOrderCreateParams(
  value: SalesOrderFormValues,
  fieldPermissions?: IndexedTableFieldPermissions,
  customFieldDefs: readonly TableCustomFieldResult[] = [],
): SalesOrderCreateParams {
  const extFields: Record<string, unknown> = {}

  for (const def of customFieldDefs) {
    if (!isCustomFieldEditable(def, fieldPermissions)) {
      continue
    }

    const fieldValue = value.extFields[def.fieldKey]

    if (!isEmptyExtValue(fieldValue)) {
      extFields[def.fieldKey] = fieldValue
    }
  }

  return {
    orgId: value.orgId,
    deptId: value.deptId,
    billType: value.billType,
    amount: value.amount,
    ...(isFieldEditable(fieldPermissions, 'remark') && value.remark
      ? { remark: value.remark }
      : {}),
    extFields,
  }
}

/**
 * 生成编辑参数，仅提交可编辑字段，自定义字段只提交改动的键
 * 清空原有可选可编辑自定义字段时显式发送 `null`，无改动时省略 `extFields`
 *
 * @param row 原行
 * @param value 表单值
 * @param fieldPermissions 当前表格生效的字段权限索引
 * @param customFieldDefs 当前可见的自定义字段定义
 * @returns 编辑入参
 */
export function buildSalesOrderUpdateParams(
  row: SalesOrderResult,
  value: SalesOrderFormValues,
  fieldPermissions?: IndexedTableFieldPermissions,
  customFieldDefs: readonly TableCustomFieldResult[] = [],
): SalesOrderUpdateParams {
  const original = row.extFields ?? {}

  const extPatch: Record<string, unknown> = {}

  for (const def of customFieldDefs) {
    if (!isCustomFieldEditable(def, fieldPermissions)) {
      continue
    }

    const key = def.fieldKey

    const nextValue = value.extFields[key]

    const prevValue = original[key]

    const hadPrev = Object.hasOwn(original, key) && isNotNil(prevValue)

    if (isEmptyExtValue(nextValue)) {
      if (hadPrev && !def.required) {
        extPatch[key] = null
      }
      continue
    }
    if (!Object.is(nextValue, prevValue)) {
      extPatch[key] = nextValue
    }
  }

  return {
    orgId: value.orgId,
    deptId: value.deptId,
    ...(isFieldEditable(fieldPermissions, 'billType')
      ? { billType: value.billType }
      : {}),
    ...(isFieldEditable(fieldPermissions, 'amount')
      ? { amount: value.amount }
      : {}),
    ...(isFieldEditable(fieldPermissions, 'remark')
      ? { remark: value.remark ?? '' }
      : {}),
    ...(Object.keys(extPatch).length > 0
      ? { extFields: extPatch }
      : {}),
    ...withVersion(row),
  }
}
