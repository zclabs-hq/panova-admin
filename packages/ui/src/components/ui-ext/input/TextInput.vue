<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Input as BaseInput } from '@panova/ui/components/ui/input'
import { useFieldPlaceholder } from '@panova/ui/composables/useFieldPlaceholder'
import { cn } from '@panova/ui/lib/cn'
import { isNotNil } from 'es-toolkit'
import { computed } from 'vue'
import { ClearableControl } from '../clearable'

// 增强输入框：在基础输入框上加清除按钮、前缀和后缀，统一控件高度
defineOptions({ name: 'TextInput', inheritAttrs: false })

const props = withDefaults(defineProps<{
  /** 自定义提示，未传时按字段名生成 */
  placeholder?: string
  /** 原生输入类型；密码和文件输入不显示清除按钮 */
  type?: string
  /** 禁止输入与清除 */
  disabled?: boolean
  /** 允许查看但不允许修改或清除 */
  readonly?: boolean
  /** 控件高度：sm 常规高度（h-control），md 宽松高度（h-control-spacious） */
  size?: 'sm' | 'md'
  /** 输入存在有效值且处于可编辑状态时展示清除按钮 */
  clearable?: boolean
  /** 输入框的额外样式类 */
  inputClass?: HTMLAttributes['class']
  /** 整个控件的额外样式类 */
  class?: HTMLAttributes['class']
}>(), {
  size: 'sm',
  clearable: true,
  type: 'text',
})

const emit = defineEmits<{
  /** 用户点击清除按钮，事件不携带参数 */
  clear: []
}>()

/** 输入框两侧的附加内容，存在时输入文字让出对应空间 */
defineSlots<{
  /** 左侧前缀图标，不拦截点击 */
  prefix?: () => unknown
  /** 右侧可点击的后缀，例如密码可见切换 */
  suffix?: () => unknown
}>()

/** 当前输入值 */
const modelValue = defineModel<string | number>({ default: '' })

/** 输入框为空时显示的提示 */
const placeholder = useFieldPlaceholder('input', props)

/** 有内容且可以编辑时显示清除按钮；密码和文件输入使用浏览器原生按钮 */
const showClear = computed(() => {
  if (!props.clearable || props.disabled || props.readonly)
    return false
  if (props.type === 'password' || props.type === 'file')
    return false

  const value = modelValue.value

  return isNotNil(value) && String(value).length > 0
})

/** 使用项目统一的控件高度，覆盖基础组件的固定高度 */
const sizeClass = computed(() => (props.size === 'sm'
  ? 'h-control'
  : 'h-control-spacious'))

/** 清空输入值，并通知调用处 */
function handleClear() {
  modelValue.value = ''
  emit('clear')
}
</script>

<template>
  <ClearableControl
    :clearable="showClear"
    :trailing-icon="Boolean($slots.suffix)"
    :disabled="props.disabled"
    :class="cn('row-inline w-full', props.class)"
    @clear="handleClear"
  >
    <!-- 前缀图标：贴在输入框左侧，不拦截点击 -->
    <span
      v-if="$slots.prefix"
      class="pointer-events-none absolute top-1/2 left-2 z-10 row -translate-y-1/2 text-muted-foreground"
    >
      <slot name="prefix" />
    </span>
    <BaseInput
      v-bind="$attrs"
      v-model="modelValue"
      :placeholder="placeholder"
      :type="props.type"
      :disabled="props.disabled"
      :readonly="props.readonly"
      :class="cn(
        sizeClass,
        $slots.prefix && 'pl-control',
        $slots.suffix && (showClear ? 'pr-14' : 'pr-control-prominent'),
        props.inputClass,
      )"
    />
    <!-- 后缀可点击：密码可见切换等操作放在输入框右侧 -->
    <span
      v-if="$slots.suffix"
      class="absolute top-1/2 right-1 z-10 row -translate-y-1/2"
    >
      <slot name="suffix" />
    </span>
  </ClearableControl>
</template>
