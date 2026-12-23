import { z } from 'zod'

/** 改密表单字段：旧密码、新密码和再次输入的新密码；校验规则在 usePasswordFormSchema 中追加 */
export const passwordFormSchema = z.object({
  oldPassword: z.string(),
  newPassword: z.string(),
  confirmPassword: z.string(),
})

/** 改密表单的值 */
export type PasswordFormValues = z.infer<typeof passwordFormSchema>

/** 重置改密表单时回填的三组空密码 */
const defaultPasswordForm: PasswordFormValues = {
  oldPassword: '',
  newPassword: '',
  confirmPassword: '',
}

/**
 * 返回一份空白的改密表单初始值，供个人中心改密与强制改密弹层共用
 *
 * @returns 空白改密表单值，每次都是新对象
 */
export function createDefaultPasswordForm(): PasswordFormValues {
  return { ...defaultPasswordForm }
}
