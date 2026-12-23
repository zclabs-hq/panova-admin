<script setup lang="ts">
import { TextInput } from '@panova/ui/components/ui-ext/input'

// 数字设置字段：输入时不限制范围，离开输入框时再将值限制在 [min, max]，空值或无效数字按下限处理
defineOptions({ name: 'SettingNumberField' })

// 未声明下限时按 0 处理，避免空输入保存为负数
const props = withDefaults(defineProps<Props>(), { min: 0 })

const emit = defineEmits<{
  /** 输入或离开输入框后回写的数字 */
  'update:modelValue': [value: number]
}>()

/** 数字设置字段参数 */
interface Props {
  /** 当前数字值 */
  modelValue: number
  /** 允许的最小值，离开输入框时会自动调整 */
  min?: number
  /** 允许的最大值；未提供时不限制上限 */
  max?: number
  /** 是否禁止编辑 */
  disabled?: boolean
}

/**
 * 把数字限制在允许范围内
 *
 * @param value 当前输入或选择的值
 * @returns 限制后的数字；不是有效数字时使用最小值
 */
function clamp(value: number): number {
  if (!Number.isFinite(value)) {
    return props.min
  }

  const upperBounded = props.max === undefined
    ? value
    : Math.min(value, props.max)

  return Math.max(upperBounded, props.min)
}

/**
 * 将输入值转换为数字并同步草稿
 * @param value 输入框当前的文本或数字
 */
function handleInput(value: string | number) {
  emit('update:modelValue', Number(value))
}

/** 输入框失焦时将数字限制在声明范围内 */
function handleBlur() {
  emit('update:modelValue', clamp(props.modelValue))
}
</script>

<template>
  <TextInput
    class="w-full min-w-0"
    type="number"
    inputmode="numeric"
    :model-value="modelValue"
    :min="min"
    :max="max"
    :disabled="disabled"
    @update:model-value="handleInput"
    @blur="handleBlur"
  />
</template>
