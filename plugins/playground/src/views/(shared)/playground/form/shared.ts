import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import { COMMON_STATUS } from '@panova/framework/enums'
import { commonStatusField, requiredText, VALIDATION_PATTERN } from '@panova/framework/lib/form'
import { t } from '@panova/framework/locales'
import { delay } from 'es-toolkit'
import { z } from 'zod'

/** 演示表单的部门选项，不请求后端 */
export const DEMO_DEPT_OPTIONS: SelectOption<string>[] = [
  { value: 'rd', label: '研发部' },
  { value: 'product', label: '产品部' },
  { value: 'sales', label: '销售部' },
  { value: 'finance', label: '财务部' },
]

/**
 * 演示表单校验：姓名、部门必填，邮箱和手机号按全局正则校验
 *
 * @returns 演示表单 schema，文案按调用时的语言生成
 */
export function createDemoFormSchema() {
  return z.object({
    name: requiredText(),
    dept: requiredText(),
    email: z.string().trim().regex(VALIDATION_PATTERN.EMAIL, t('page.playground.form.emailInvalid')),
    phone: z.string().trim().refine(value => !value || VALIDATION_PATTERN.PHONE.test(value), t('page.playground.form.phoneInvalid')),
    status: commonStatusField,
    remark: z.string(),
  })
}

/** 演示表单的字段值 */
export type DemoFormValues = z.infer<ReturnType<typeof createDemoFormSchema>>

/** 演示表单的初始值 */
export function createDefaultDemoForm(): DemoFormValues {
  return {
    name: '',
    dept: '',
    email: '',
    phone: '',
    status: COMMON_STATUS.ENABLED,
    remark: '',
  }
}

/** 模拟一次保存请求的耗时 */
export function simulateSave(): Promise<void> {
  return delay(800)
}
