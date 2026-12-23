import type { MaybeRefOrGetter } from 'vue'
import { MENU_TYPE } from '@panova/framework/enums'
import { computed, toValue } from 'vue'
import { useI18n } from 'vue-i18n'
import { z } from 'zod'
import { buttonFormSchema } from '../shared/button-form'
import { menuFormSchema } from '../shared/menu-form'

/** 菜单表单的字段结构，校验在这些字段上追加 */
const { shape: menuShape } = menuFormSchema

/** 按钮表单的字段结构，校验在这些字段上追加 */
const { shape: buttonShape } = buttonFormSchema

interface UseMenuFormSchemasOptions {
  isRoot?: MaybeRefOrGetter<boolean>
}

/**
 * 菜单表单的校验规则，包含多语言错误提示和需要同时检查多个字段的规则
 *
 * @param options isRoot 以响应式方式传入，决定是否要求填写分组名
 * @returns 目录/菜单、按钮整表校验 schema
 */
export function useMenuFormSchemas(options: UseMenuFormSchemasOptions = {}) {
  const { t } = useI18n()

  /** 菜单至少选择一个可用业务域 */
  const domains = computed(() => z.array(z.number()).min(1, t('page.system.menu.domainsRequired')))

  /**
   * 只有一级菜单要求填写分组名，isRoot 未传时按非一级处理
   *
   * @returns 需要必填分组名时为 true
   */
  function shouldRequireGroupLabel(): boolean {
    return options.isRoot
      ? toValue(options.isRoot)
      : false
  }

  /** 目录和页面菜单的动态表单约束 */
  const menuSchema = computed(() =>
    menuFormSchema.extend({
      name: menuShape.name.min(1, t('form.required')),
      type: z.literal([MENU_TYPE.DIRECTORY, MENU_TYPE.MENU]),
      pluginId: menuShape.pluginId.max(64, t('page.system.menu.pluginIdMaxLength')),
      domains: domains.value,
    }).superRefine((value, ctx) => {
      if (shouldRequireGroupLabel() && !value.groupLabel) {
        ctx.addIssue({
          code: 'custom',
          message: t('form.required'),
          path: ['groupLabel'],
        })
      }

      if (value.linkUrl && value.iframeUrl) {
        ctx.addIssue({
          code: 'custom',
          message: t('page.system.menu.linkIframeExclusive'),
          path: ['linkUrl'],
        })
        ctx.addIssue({
          code: 'custom',
          message: t('page.system.menu.linkIframeExclusive'),
          path: ['iframeUrl'],
        })
      }

      if (value.type !== MENU_TYPE.MENU)
        return

      if (value.linkUrl)
        return

      if (!value.routeName) {
        ctx.addIssue({
          code: 'custom',
          message: t('form.required'),
          path: ['routeName'],
        })
      }
      if (!value.routePath) {
        ctx.addIssue({
          code: 'custom',
          message: t('form.required'),
          path: ['routePath'],
        })
      }
      if (!value.iframeUrl && !value.component) {
        ctx.addIssue({
          code: 'custom',
          message: t('form.required'),
          path: ['component'],
        })
      }
    }),
  )

  /** 按钮权限表单的动态约束 */
  const buttonSchema = computed(() =>
    buttonFormSchema.extend({
      name: buttonShape.name.min(1, t('form.required')),
      permission: buttonShape.permission.min(1, t('form.required')),
      domains: domains.value,
    }),
  )

  return { menuSchema, buttonSchema }
}
