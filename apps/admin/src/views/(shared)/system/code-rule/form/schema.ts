import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { codeRuleFormSchema } from '../shared/rule-form'

/** 编码规则表单的字段结构，校验在这些字段上追加 */
const { shape } = codeRuleFormSchema

/**
 * 编码规则表单校验，只检查必填和范围，其余交给后端
 *
 * @returns 规则表单的响应式校验 schema
 */
export function useCodeRuleFormSchema() {
  const { t } = useI18n()

  /** 规则表单的响应式校验规则 */
  return computed(() => codeRuleFormSchema.extend({
    ruleCode: shape.ruleCode.trim().min(1, t('form.required')),
    ruleName: shape.ruleName.trim().min(1, t('form.required')),
    maxLength: shape.maxLength.int().min(1, t('form.invalid')).max(255, t('form.invalid')),
    variables: shape.variables
      .refine(rows => rows.every(row => row.code.trim().length > 0 && row.name.trim().length > 0), t('page.system.codeRule.form.variableIncomplete')),
  }))
}
