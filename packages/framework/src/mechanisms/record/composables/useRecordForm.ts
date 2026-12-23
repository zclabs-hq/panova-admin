import type { StandardSchemaV1 } from '@tanstack/vue-form'
import { revalidateLogic, useForm } from '@tanstack/vue-form'

interface UseRecordFormOptions<TForm> {
  /** 表单初始值 */
  defaultValues: TForm
  /** 整表校验规则 */
  schema: StandardSchemaV1<TForm>
  /** 校验未通过时的回调，用于定位首个错误字段 */
  onSubmitInvalid?: () => void
  /** 表单通过校验后的提交回调 */
  onSubmit: (value: TForm) => void | Promise<void>
}

/**
 * 创建记录页表单，提交时校验整张表单，首次提交后随字段变化重新校验
 *
 * @param options 初始值、校验规则与提交回调
 * @returns TanStack Form 实例
 */
export function useRecordForm<TForm>(options: UseRecordFormOptions<TForm>) {
  /** 新建和编辑共用的表单 */
  const form = useForm({
    onSubmitInvalid: options.onSubmitInvalid,
    defaultValues: options.defaultValues,
    // 校验未通过时仍允许点击提交，由校验器拦截保存并展示错误
    canSubmitWhenInvalid: true,
    // 首次提交前不随输入校验，提交后在字段变化时重新校验
    validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
    validators: {
      onDynamic: options.schema,
    },
    onSubmit: ({ value }) => options.onSubmit(value),
  })

  return { form }
}

/** 记录页表单实例的类型，字段组件以它声明 `form` prop */
export type RecordFormApi<TForm> = ReturnType<typeof useRecordForm<TForm>>['form']
