import { VALIDATION_PATTERN } from '@panova/framework/lib/form'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { z } from 'zod'
import { userFormSchema } from '../shared/user-form'

/** 用户表单的字段结构，校验在这些字段上追加 */
const { shape } = userFormSchema

/**
 * 用户基础信息整表校验：所有字段规则集中一处，交由表单级校验器按字段路径分发错误，
 * 无需为每个字段单独挂 onChange 校验
 *
 * @returns 随语言切换刷新文案的用户整表 schema
 */
export function useUserFormSchemas() {
  const { t } = useI18n()

  /** 用户创建与编辑的响应式规则 */
  const userSchema = computed(() =>
    userFormSchema.extend({
      account: shape.account
        .min(1, t('form.required'))
        .regex(VALIDATION_PATTERN.ACCOUNT, t('form.accountInvalid')),
      nickname: z.string().min(1, t('form.required')),
      realName: z.string().min(1, t('form.required')),
      email: z.string()
        .min(1, t('form.required'))
        .refine(v => VALIDATION_PATTERN.EMAIL.test(v), {
          message: t('form.invalid'),
        }),
      phone: z.string().refine(
        v => v === '' || VALIDATION_PATTERN.PHONE.test(v),
        {
          message: t('form.invalid'),
        },
      ),
    }),
  )

  return { userSchema }
}
