<script setup lang="ts">
import { Checkbox } from '@panova/ui/components/ui/checkbox'
import { Label } from '@panova/ui/components/ui/label'
import { cn } from '@panova/ui/lib/cn'

// 勾选框加文字的单个选项：点文字也能切换，最小高度和同排输入框一致，禁用时文字变灰
defineOptions({ name: 'LabeledCheckbox' })

const props = withDefaults(defineProps<{
  /** 当前是否勾选 */
  modelValue: boolean
  /** 选项文字；需要追加提示等内容时改用默认插槽 */
  label?: string
  /** 禁止切换勾选状态 */
  disabled?: boolean
}>(), {
  label: '',
  disabled: false,
})

/** Checkbox 可能抛出 indeterminate，这里统一转成布尔值再通知调用方 */
const emit = defineEmits<{
  /** 用户切换后的勾选状态 */
  'update:modelValue': [value: boolean]
}>()

/** 选项文字区域 */
defineSlots<{
  /** 替换选项文字，需要在文字后追加提示等内容时使用 */
  default?: () => unknown
}>()
</script>

<template>
  <Label
    :class="cn(
      'min-h-control w-fit gap-tight leading-normal font-normal',
      props.disabled ? 'cursor-not-allowed text-muted-foreground' : 'cursor-pointer',
    )"
  >
    <Checkbox
      :model-value="props.modelValue"
      :disabled="props.disabled"
      @update:model-value="value => emit('update:modelValue', value === true)"
    />
    <slot>{{ props.label }}</slot>
  </Label>
</template>
