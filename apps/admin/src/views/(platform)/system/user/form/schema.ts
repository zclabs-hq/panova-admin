import type { MaybeRefOrGetter } from 'vue'
import { VALIDATION_PATTERN } from '@panova/framework/lib/form'
import { computed, toValue } from 'vue'
import { useI18n } from 'vue-i18n'
import { platformUserFormSchema } from '../shared/user-form'

/** 平台用户表单的字段结构，校验在这些字段上追加 */
const { shape } = platformUserFormSchema

interface UsePlatformUserFormSchemaOptions {
  /** 是否编辑态；编辑态不在本表单维护角色，故不校验角色必填 */
  isEdit?: MaybeRefOrGetter<boolean>
}

/**
 * 平台用户整表校验，新增时要求分配平台角色，初始密码由提交流程处理
 *
 * @param options isEdit 以响应式方式传入，决定是否要求分配平台角色
 * @returns 随语言切换刷新文案的整表 schema
 */
export function usePlatformUserFormSchema(options: UsePlatformUserFormSchemaOptions = {}) {
  const { t } = useI18n()

  return computed(() =>
    platformUserFormSchema.extend({
      account: shape.account
        .min(1, t('form.required'))
        .regex(VALIDATION_PATTERN.ACCOUNT, t('form.accountInvalid')),
      phone: shape.phone.refine(
        value => value === '' || VALIDATION_PATTERN.PHONE.test(value),
        {
          message: t('form.invalid'),
        },
      ),
      email: shape.email.refine(
        value => value === '' || VALIDATION_PATTERN.EMAIL.test(value),
        {
          message: t('form.invalid'),
        },
      ),
    }).superRefine((value, ctx) => {
      // 新增平台用户时必须至少分配一个平台角色；编辑态不在此表单维护角色
      const editing = toValue(options.isEdit) ?? false

      if (!editing && value.roleIds.length === 0) {
        ctx.addIssue({
          code: 'custom',
          message: t('page.system.user.platformRoleRequired'),
          path: ['roleIds'],
        })
      }
    }),
  )
}
