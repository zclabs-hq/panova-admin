import { computed, useAttrs } from 'vue'
import { useI18n } from 'vue-i18n'

/**
 * 优先保留调用方指定的提示（包括空字符串），否则使用 FormField 传给控件的字段名
 * @param kind 输入或选择控件
 * @param props 控件属性
 * @param props.placeholder 调用方指定的占位文字
 * @param props.variant 组内控件左侧已有字段名
 */
export function useFieldPlaceholder(kind: 'input' | 'select', props: { placeholder?: string, variant?: string }) {
  const attrs = useAttrs()

  const { t } = useI18n()

  return computed(() => {
    if (props.placeholder != null)
      return props.placeholder

    const label = attrs['aria-label']

    if (props.variant === 'group' || typeof label !== 'string' || !label.trim()) {
      return kind === 'input'
        ? t('fields.inputPrompt')
        : t('fields.selectPrompt')
    }
    return kind === 'input'
      ? t('fields.inputPlaceholder', { label })
      : t('fields.selectPlaceholder', { label })
  })
}
