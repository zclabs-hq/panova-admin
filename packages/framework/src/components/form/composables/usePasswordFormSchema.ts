import { useSystemSettingStore } from '@panova/framework/stores/system-setting'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { passwordFormSchema as passwordFormFields } from '../utils/password-form'

/** 密码最大长度；后端仅接收密码哈希，长度上限只能固定在前端约束 */
const PASSWORD_MAX_LENGTH = 32

/** 改密表单的字段结构，校验在这些字段上追加 */
const { shape } = passwordFormFields

/**
 * 按平台密码策略生成改密校验规则，个人中心与强制改密弹层共用
 * 后端仅接收密码摘要，长度与复杂度由前端校验
 *
 * @returns 新密码 schema、完整改密表单 schema，及随策略变化的密码提示
 */
export function usePasswordFormSchema() {
  const { t } = useI18n()

  /** 当前生效的密码复杂度策略 */
  const settingStore = useSystemSettingStore()

  /** 按当前平台或租户策略构建新密码校验 */
  const passwordSchema = computed(() => {
    const policy = settingStore.passwordRule

    let schema = shape.newPassword
      .min(policy.minLength, t('password.min', { min: policy.minLength }))
      .max(PASSWORD_MAX_LENGTH, t('password.max', { max: PASSWORD_MAX_LENGTH }))
    if (policy.requireUppercase) {
      schema = schema.regex(/[A-Z]/, t('password.requireUppercase'))
    }
    if (policy.requireLowercase) {
      schema = schema.regex(/[a-z]/, t('password.requireLowercase'))
    }
    if (policy.requireNumber) {
      schema = schema.regex(/\d/, t('password.requireNumber'))
    }
    if (policy.requireSymbol) {
      schema = schema.regex(/[^A-Z0-9]/i, t('password.requireSymbol'))
    }
    return schema
  })

  // 改密输入框下方的提示文案，长度与复杂度要求都跟随当前生效的密码策略动态拼装
  const passwordHint = computed(() => {
    const policy = settingStore.passwordRule

    const rules: string[] = []

    if (policy.requireUppercase)
      rules.push(t('password.ruleUppercase'))
    if (policy.requireLowercase)
      rules.push(t('password.ruleLowercase'))
    if (policy.requireNumber)
      rules.push(t('password.ruleNumber'))
    if (policy.requireSymbol)
      rules.push(t('password.ruleSymbol'))
    if (rules.length === 0) {
      return t('password.hintLengthOnly', { min: policy.minLength, max: PASSWORD_MAX_LENGTH })
    }
    return t('password.hintWithRules', {
      min: policy.minLength,
      max: PASSWORD_MAX_LENGTH,
      rules: rules.join(t('common.listSeparator')),
    })
  })

  /** 原密码、新密码和确认密码的完整表单约束 */
  const passwordFormSchema = computed(() =>
    passwordFormFields.extend({
      oldPassword: shape.oldPassword.min(1, t('form.required')),
      newPassword: passwordSchema.value,
      confirmPassword: shape.confirmPassword.min(1, t('form.required')),
    }).refine(
      value => value.newPassword === value.confirmPassword,
      {
        message: t('password.mismatch'),
        path: ['confirmPassword'],
      },
    ),
  )

  return { passwordSchema, passwordHint, passwordFormSchema }
}
