import type { Ref } from 'vue'
import { CUSTOM_FIELD_TYPE } from '@panova/framework/enums'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  CUSTOM_FIELD_KEY_PATTERN,
  customFieldFormSchema,
  parseCustomFieldOptions,
} from '../shared'

/** 自定义字段表单的基础字段形状 */
const { shape } = customFieldFormSchema

/**
 * 自定义字段表单校验：按新增/编辑模式与字段类型校验必填、键正则、字典编码和静态选项
 *
 * @param mode 当前表单模式（新增或编辑）
 * @returns 整表校验规则
 */
export function useCustomFieldFormSchemas(mode: Ref<OperateMode>) {
  const { t } = useI18n()

  /** 新增时检查业务实体和字段键，编辑时保留原值 */
  const customFieldSchema = computed(() => {
    const isEdit = mode.value === 'edit'

    return customFieldFormSchema.extend({
      entityCode: isEdit
        ? shape.entityCode
        : shape.entityCode.trim().min(1, t('form.required')),
      fieldKey: isEdit
        ? shape.fieldKey
        : shape.fieldKey
            .trim()
            .min(1, t('form.required'))
            .regex(CUSTOM_FIELD_KEY_PATTERN, t('page.system.customField.fieldKeyPattern')),
      label: shape.label
        .trim()
        .min(1, t('form.required'))
        .max(64, t('form.maxLength', {
          label: t('page.system.customField.label'),
          max: 64,
        })),
      dictCode: shape.dictCode
        .trim()
        .max(64, t('form.maxLength', {
          label: t('page.system.customField.dictCode'),
          max: 64,
        })),
    }).superRefine((value, ctx) => {
      // 字典字段必须指定字典，静态单选字段至少需要一个选项
      if (value.fieldType === CUSTOM_FIELD_TYPE.DICT && value.dictCode.trim().length === 0) {
        ctx.addIssue({
          code: 'custom',
          path: ['dictCode'],
          message: t('form.required'),
        })
      }

      if (value.fieldType === CUSTOM_FIELD_TYPE.SELECT && parseCustomFieldOptions(value.optionsText).length === 0) {
        ctx.addIssue({
          code: 'custom',
          path: ['optionsText'],
          message: t('page.system.customField.optionsRequired'),
        })
      }
    })
  })

  return { customFieldSchema }
}
