import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { positionFormSchema } from '../shared'

/** 岗位表单的字段结构，校验在这些字段上追加 */
const { shape } = positionFormSchema

/**
 * 岗位表单校验：复用 shared 字段形状，附加 i18n 必填提示
 *
 * @returns 岗位整表校验 schema
 */
export function usePositionFormSchemas() {
  const { t } = useI18n()

  /** 新建与编辑岗位的响应式规则 */
  const positionSchema = computed(() =>
    positionFormSchema.extend({
      name: shape.name.min(1, t('form.required')),
      code: shape.code.min(1, t('form.required')),
    }),
  )

  return { positionSchema }
}
