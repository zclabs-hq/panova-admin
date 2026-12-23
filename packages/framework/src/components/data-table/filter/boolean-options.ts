import type { I18nFn } from '@panova/framework/locales'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'

/**
 * 布尔筛选的是/否选项，文案随当前语言变化
 * @param t 当前语言的文案函数
 */
export function createBooleanFilterOptions(t: I18nFn): SelectOption[] {
  return [
    {
      label: t('common.yes'),
      value: 'true',
    },
    {
      label: t('common.no'),
      value: 'false',
    },
  ]
}

/**
 * 把是/否选项的值还原为布尔筛选值；选项值由 createBooleanFilterOptions 生成，布尔值写入下拉时转成同样的字符串
 * @param value 下拉框回传的选项值
 */
export function parseBooleanOption(value: unknown): boolean {
  return value === 'true'
}
