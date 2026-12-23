import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { dictFormSchema } from '../shared/dict-form'
import { dictEntryFormSchema } from '../shared/dict-item-form'

/** 字典表单的字段结构，校验在这些字段上追加 */
const { shape: dictShape } = dictFormSchema

/** 字典项表单的字段结构，校验在这些字段上追加 */
const { shape: dictEntryShape } = dictEntryFormSchema

/**
 * 字典/字典项表单校验：复用 shared 字段形状，附加 i18n 提示
 *
 * @returns 字典、字典项整表校验 schema
 */
export function useDictFormSchemas() {
  const { t } = useI18n()

  /** 字典类型的响应式校验规则 */
  const dictSchema = computed(() =>
    dictFormSchema.extend({
      name: dictShape.name.min(1, t('form.required')),
      code: dictShape.code.min(1, t('form.required')).regex(/^[a-z][a-z0-9_]*$/, t('form.invalid')),
    }),
  )

  /** 字典项的响应式校验规则 */
  const dictEntrySchema = computed(() =>
    dictEntryFormSchema.extend({
      label: dictEntryShape.label.min(1, t('form.required')),
      value: dictEntryShape.value.min(1, t('form.required')),
    }),
  )

  return { dictSchema, dictEntrySchema }
}
