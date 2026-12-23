import type { PasswordFormValues } from './utils/password-form'
import { toDynamicSchema } from '@panova/framework/lib/form'
import { revalidateLogic, useForm } from '@tanstack/vue-form'
import { usePasswordFormSchema } from './composables/usePasswordFormSchema'
import { createDefaultPasswordForm } from './utils/password-form'

/** 改密表单的提交回调 */
interface UsePasswordChangeFormOptions {
  /** 校验未通过时的回调，用于定位首个错误字段 */
  onSubmitInvalid?: () => void
  /** 通过校验后提交三个密码 */
  onSubmit: (value: PasswordFormValues) => unknown
}

/**
 * 创建改密表单，个人中心改密和强制改密弹层共用：提交时校验整张表单，首次提交后随输入重新校验
 *
 * @param options 提交与校验失败的回调
 * @returns TanStack Form 实例，交给 `PasswordChangeFields` 渲染字段
 */
export function usePasswordChangeForm(options: UsePasswordChangeFormOptions) {
  /** 按当前密码策略生成的校验规则 */
  const schemas = usePasswordFormSchema()

  /** 当前密码、新密码和确认密码 */
  const form = useForm({
    onSubmitInvalid: options.onSubmitInvalid,
    defaultValues: createDefaultPasswordForm(),
    canSubmitWhenInvalid: true,
    validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
    validators: {
      onDynamic: toDynamicSchema(schemas.passwordFormSchema),
    },
    onSubmit: ({ value }) => options.onSubmit(value),
  })

  return { form }
}

/** 改密表单实例的类型，`PasswordChangeFields` 以它声明 `form` prop */
export type PasswordChangeFormApi = ReturnType<typeof usePasswordChangeForm>['form']
