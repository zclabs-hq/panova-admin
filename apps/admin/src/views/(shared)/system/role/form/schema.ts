import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { roleFormSchema } from '../shared/role-form'

/** 角色表单的字段结构，校验在这些字段上追加 */
const { shape } = roleFormSchema

/**
 * 角色表单校验：复用 shared 字段形状，附加 i18n 必填提示
 *
 * @returns 角色整表校验 schema
 */
export function useRoleFormSchemas() {
  const { t } = useI18n()

  /** 角色新增和编辑共用的动态约束 */
  const roleSchema = computed(() =>
    roleFormSchema.extend({
      name: shape.name.min(1, t('form.required')),
      code: shape.code.min(1, t('form.required')),
    }),
  )

  return { roleSchema }
}
