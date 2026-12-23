import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { deptFormSchema } from '../shared/dept-form'
import { orgFormSchema } from '../shared/org-form'

/** 组织表单的字段结构，校验在这些字段上追加 */
const { shape: orgShape } = orgFormSchema

/** 部门表单的字段结构，校验在这些字段上追加 */
const { shape: deptShape } = deptFormSchema

/**
 * 组织/部门表单校验：复用 shared 字段形状，附加 i18n 必填提示
 *
 * @returns 组织、部门整表校验 schema
 */
export function useOrgFormSchemas() {
  const { t } = useI18n()

  /** 组织创建与编辑的响应式规则 */
  const orgSchema = computed(() =>
    orgFormSchema.extend({
      name: orgShape.name.min(1, t('form.required')),
      code: orgShape.code.min(1, t('form.required')),
    }),
  )

  /** 部门创建与编辑的响应式规则 */
  const deptSchema = computed(() =>
    deptFormSchema.extend({
      orgId: deptShape.orgId.min(1, t('form.required')),
      name: deptShape.name.min(1, t('form.required')),
      code: deptShape.code.min(1, t('form.required')),
    }),
  )

  return { orgSchema, deptSchema }
}
