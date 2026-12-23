import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { tenantFormSchema } from '../shared'

/** 租户表单的字段结构，校验在这些字段上追加 */
const { shape } = tenantFormSchema

/**
 * 新建时必须选择初始管理员，编辑表单只校验可修改的字段
 *
 * @returns 新建与编辑两套表单校验 schema
 */
export function useTenantFormSchemas() {
  const { t } = useI18n()

  /** 新建租户的响应式校验规则 */
  const createSchema = computed(() =>
    tenantFormSchema.extend({
      planId: shape.planId.min(1, t('form.required')),
      name: shape.name.min(1, t('form.required')),
      fullName: shape.fullName.min(1, t('form.required')),
      ownerUserId: shape.ownerUserId.min(1, t('form.required')),
    }),
  )

  /** 编辑租户的响应式校验规则 */
  const updateSchema = computed(() =>
    tenantFormSchema.extend({
      planId: shape.planId.min(1, t('form.required')),
      name: shape.name.min(1, t('form.required')),
      fullName: shape.fullName.min(1, t('form.required')),
    }),
  )

  return { createSchema, updateSchema }
}
