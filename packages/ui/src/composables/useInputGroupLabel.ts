import type { InjectionKey, Ref } from 'vue'
import { computed, inject, useAttrs } from 'vue'

/** 固定标题和左侧下拉选中的字段名仅在当前输入框组内共享 */
export const INPUT_GROUP_LABEL_KEY: InjectionKey<{
  label: Readonly<Ref<string | undefined>>
  fieldLabel: Ref<string | undefined>
}> = Symbol('input-group-label')

/**
 * 控件已有独立名称或关联标题时，保留调用方的设置
 * @param controlLabel 控件自身的默认名称，例如左侧的“选择字段”
 */
export function useInputGroupLabel(controlLabel?: () => string | undefined) {
  const group = inject(INPUT_GROUP_LABEL_KEY, undefined)

  const attrs = useAttrs()

  return computed(() => {
    const name = attrs['aria-label']

    if (typeof name === 'string')
      return name
    if (attrs['aria-labelledby'])
      return undefined
    return controlLabel?.() ?? group?.label.value ?? group?.fieldLabel.value
  })
}
