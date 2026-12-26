<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { InputGroupAddon, InputGroupInput } from '@panova/ui/components/ui/input-group'
import { useInputGroupLabel } from '@panova/ui/composables/useInputGroupLabel'
import { cn } from '@panova/ui/lib/cn'
import { isNotNil } from 'es-toolkit'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { ClearTrigger } from '../clearable'

// 输入框组内的无边框输入：在 InputGroupInput 上补前缀插槽和清除按钮，回车触发搜索
defineOptions({ name: 'InputGroupTextInput', inheritAttrs: false })

/** 禁用和只读时关闭清除入口 */
const props = withDefaults(defineProps<{
  /** 搜索输入框的占位说明 */
  placeholder?: string
  /** 禁止输入和清除 */
  disabled?: boolean
  /** 允许查看但不允许修改或清除 */
  readonly?: boolean
  /** 有内容且可编辑时展示清除按钮 */
  clearable?: boolean
  /** 输入框的额外样式类 */
  inputClass?: HTMLAttributes['class']
}>(), {
  clearable: true,
})

const emit = defineEmits<{
  /** 用户在输入框按下回车，事件不携带参数 */
  enter: []
  /** 用户清空搜索词，事件不携带参数 */
  clear: []
}>()

/** 输入框左侧的前缀 */
defineSlots<{
  /** 前缀图标，例如放大镜 */
  prefix?: () => unknown
}>()

/** 当前搜索文本 */
const modelValue = defineModel<string | number>({ default: '' })

const { t } = useI18n()

/** 输入框的读屏名称，独立于占位提示 */
const groupLabel = useInputGroupLabel()

/** 有内容且可编辑时才显示清除按钮 */
const showClear = computed(() => {
  if (!props.clearable || props.disabled || props.readonly)
    return false

  const value = modelValue.value

  return isNotNil(value) && String(value).length > 0
})

/** 清空输入值，并通知调用处 */
function handleClear() {
  modelValue.value = ''
  emit('clear')
}
</script>

<template>
  <!-- 前缀图标（如放大镜）：作为 inline-start 附加区，点击聚焦输入框 -->
  <InputGroupAddon v-if="$slots.prefix">
    <slot name="prefix" />
  </InputGroupAddon>
  <InputGroupInput
    v-model="modelValue"
    v-bind="$attrs"
    :aria-label="groupLabel"
    :placeholder="props.placeholder ?? t('fields.inputPrompt')"
    :disabled="props.disabled"
    :readonly="props.readonly"
    :class="cn('text-sm', props.inputClass)"
    @keydown.enter="emit('enter')"
  />
  <!-- 有值且可清除时，在 inline-end 使用全局统一的清除按钮 -->
  <InputGroupAddon v-if="showClear" align="inline-end">
    <ClearTrigger inline @clear="handleClear" />
  </InputGroupAddon>
</template>
