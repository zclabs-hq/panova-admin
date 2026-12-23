import type { IndexedTableFieldPermissions } from '@panova/framework/mechanisms/field-permission'
import type { TableCustomFieldResult } from '@panova/framework/service/api'
import type { Ref } from 'vue'
import { useDict } from '@panova/framework/composables/useDict'
import { CUSTOM_FIELD_TYPE } from '@panova/framework/enums'
import { isCustomFieldEditable, isFieldEditable } from '@panova/framework/mechanisms/field-permission'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { z } from 'zod'
import { salesOrderAmountIssue } from '../shared/sales-order-amount'
import { salesOrderFormSchema } from '../shared/sales-order-form'

/** 销售订单表单的字段结构，校验在这些字段上追加 */
const { shape } = salesOrderFormSchema

/** 自定义文本字段的最大字符数，与后端 SysCustomFieldDef.MAX_TEXT_LENGTH 一致 */
const CUSTOM_FIELD_MAX_TEXT_LENGTH = 500

/** 自定义整数字段的十进制整数正则 */
const INTEGER_TEXT_PATTERN = /^[+-]?\d+$/

/** 自定义小数字段的十进制有限数字正则，排除 NaN、Infinity 与非十进制前缀 */
const DECIMAL_TEXT_PATTERN = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i

/**
 * 判断自定义整数字段的输入是否合法
 *
 * @param raw 表单中的原始值
 * @returns 合法整数时返回 true
 */
function isValidIntegerValue(raw: unknown): boolean {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && Number.isInteger(raw)
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim()

    return INTEGER_TEXT_PATTERN.test(trimmed) && Number.isFinite(Number(trimmed))
  }
  return false
}

/**
 * 判断自定义小数字段的输入是否为有限十进制数
 *
 * @param raw 表单中的原始值
 * @returns 合法有限数字时返回 true
 */
function isValidDecimalValue(raw: unknown): boolean {
  if (typeof raw === 'number') {
    return Number.isFinite(raw)
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim()

    return DECIMAL_TEXT_PATTERN.test(trimmed) && Number.isFinite(Number(trimmed))
  }
  return false
}

/**
 * 销售订单表单校验，仅编辑模式下隐藏字段跳过前端必填与范围校验
 *
 * @param mode 当前表单模式（新增或编辑）
 * @param fieldPermissions 当前用户生效字段权限
 * @param customFieldDefs 当前实体已启用的自定义字段定义
 * @returns 整表校验规则
 */
export function useSalesOrderFormSchemas(
  mode: Ref<OperateMode>,
  fieldPermissions: Ref<IndexedTableFieldPermissions>,
  customFieldDefs: Ref<readonly TableCustomFieldResult[]>,
) {
  const { t } = useI18n()

  const dict = useDict()

  /** 编辑时隐藏与只读字段均免于校验，自定义字段按当前租户的可见定义检查 */
  const salesOrderSchema = computed(() => {
    const isEdit = mode.value === 'edit'

    return salesOrderFormSchema.extend({
      orgId: shape.orgId.min(1, t('form.required')),
      deptId: shape.deptId.min(1, t('form.required')),
      billType: isEdit && !isFieldEditable(fieldPermissions.value, 'billType')
        ? shape.billType
        : shape.billType.min(1, t('form.required')),
      amount: isEdit && !isFieldEditable(fieldPermissions.value, 'amount')
        ? shape.amount
        : z.number().superRefine((value, ctx) => {
            const issue = salesOrderAmountIssue(value)

            if (issue === 'negative') {
              ctx.addIssue({
                code: 'custom',
                message: t('page.sales.order.amountNonNegative'),
              })
              return
            }
            if (issue === 'precision') {
              ctx.addIssue({
                code: 'custom',
                message: t('page.sales.order.amountPrecision'),
              })
            }
          }),
      extFields: shape.extFields.superRefine((values, ctx) => {
        for (const def of customFieldDefs.value) {
          if (!isCustomFieldEditable(def, fieldPermissions.value)) {
            continue
          }

          const raw = values[def.fieldKey]

          const isEmpty = raw == null || (typeof raw === 'string' && raw.trim() === '')

          // 1. 缺值时只检查是否必填，布尔值 false 和数字 0 都是有效输入
          if (isEmpty) {
            if (def.required) {
              ctx.addIssue({
                code: 'custom',
                path: [def.fieldKey],
                message: t('form.required'),
              })
            }
            continue
          }

          // 2. 文本检查长度，整数和小数分别检查输入格式
          if (def.fieldType === CUSTOM_FIELD_TYPE.TEXT) {
            if (typeof raw !== 'string') {
              ctx.addIssue({
                code: 'custom',
                path: [def.fieldKey],
                message: t('form.invalid'),
              })
              continue
            }
            if (raw.length > CUSTOM_FIELD_MAX_TEXT_LENGTH) {
              ctx.addIssue({
                code: 'custom',
                path: [def.fieldKey],
                message: t('form.maxLength', {
                  label: def.label,
                  max: CUSTOM_FIELD_MAX_TEXT_LENGTH,
                }),
              })
            }
            continue
          }

          if (def.fieldType === CUSTOM_FIELD_TYPE.NUMBER && !isValidIntegerValue(raw)) {
            ctx.addIssue({
              code: 'custom',
              path: [def.fieldKey],
              message: t('page.sales.order.integerInvalid'),
            })
            continue
          }

          if (def.fieldType === CUSTOM_FIELD_TYPE.DECIMAL && !isValidDecimalValue(raw)) {
            ctx.addIssue({
              code: 'custom',
              path: [def.fieldKey],
              message: t('page.sales.order.numberInvalid'),
            })
            continue
          }

          // 3. 单选值须在配置的选项中，字典选项已加载时也要校验
          if (def.fieldType === CUSTOM_FIELD_TYPE.SELECT && def.options && def.options.length > 0) {
            if (typeof raw !== 'string' || !def.options.includes(raw)) {
              ctx.addIssue({
                code: 'custom',
                path: [def.fieldKey],
                message: t('page.sales.order.optionInvalid'),
              })
            }
            continue
          }

          if (def.fieldType === CUSTOM_FIELD_TYPE.DICT && def.dictCode) {
            const dictOptions = dict.optionsOf(def.dictCode)

            if (dictOptions.length > 0 && (typeof raw !== 'string' || !dictOptions.some(option => option.value === raw))) {
              ctx.addIssue({
                code: 'custom',
                path: [def.fieldKey],
                message: t('page.sales.order.optionInvalid'),
              })
            }
          }
        }
      }),
    })
  })

  return { salesOrderSchema }
}
