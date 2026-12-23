import type { UserFormValues } from '../shared/user-form'
import { toDynamicSchema } from '@panova/framework/lib/form'
import { revalidateLogic, useForm } from '@tanstack/vue-form'
import { useUserFormSchemas } from '../form/schema'

interface UseUserBasicFormOptions {
  /** 表单初始值，新增时传默认对象，编辑时传当前行数据 */
  defaultValues: UserFormValues
  onSubmitInvalid?: () => void
  /** 表单通过校验后的提交回调 */
  onSubmit: (value: UserFormValues) => void
}

/**
 * 用户基础信息表单实例：封装 TanStack Form
 * 使用 zod schema 校验，并暴露表单实例和字段 schema
 *
 * @param options 表单初始值与通过校验后的提交回调
 * @returns TanStack Form 实例与整表校验 schema
 */
export function useUserBasicForm(options: UseUserBasicFormOptions) {
  /** 用户基础资料的响应式校验规则 */
  const schemas = useUserFormSchemas()

  /** 用户创建和编辑共用的资料表单 */
  const form = useForm({
    onSubmitInvalid: options.onSubmitInvalid,
    defaultValues: options.defaultValues,
    // 允许在字段未全通过时点击提交，由校验器统一拦截并展示错误
    canSubmitWhenInvalid: true,
    // 首次提交前不打扰输入，提交后再按字段实时校验
    validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
    validators: {
      onDynamic: toDynamicSchema(schemas.userSchema),
    },
    onSubmit: ({ value }) => {
      options.onSubmit(value)
    },
  })

  return {
    form,
  }
}

export type UserBasicFormApi = ReturnType<typeof useUserBasicForm>['form']
