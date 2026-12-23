<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '@panova/ui/lib/cn'
import { computed } from 'vue'
import ClearTrigger from './ClearTrigger.vue'

// 为输入、选择和弹出触发器统一提供定位、尾部留白与清除按钮
defineOptions({ name: 'ClearableControl' })

const props = withDefaults(defineProps<{
  /** 当前控件是否有可清除的值 */
  clearable?: boolean
  /** 末尾是否还有下拉箭头、加载图标等固定图标 */
  trailingIcon?: boolean
  /** 禁止点击清除按钮 */
  disabled?: boolean
  /** 附加到控件容器的样式类 */
  class?: HTMLAttributes['class']
}>(), {
  clearable: false,
  trailingIcon: false,
})

const emit = defineEmits<{
  /** 用户点击清除按钮 */
  clear: []
}>()

/** 被包裹的控件 */
defineSlots<{
  /** 输入框、选择框或弹层触发器 */
  default?: () => unknown
}>()

/** 有清除按钮时提前收窄文本，避免与按钮或末尾图标重叠 */
const reserveClass = computed(() => {
  if (!props.clearable)
    return undefined

  return props.trailingIcon
    ? '[&>[data-slot=button]:not([data-clear-trigger])>:first-child]:pr-control-prominent [&>[data-slot=select-trigger]>[data-slot=select-value]]:pr-control-prominent'
    : '[&>[data-slot=button]:not([data-clear-trigger])>:first-child]:pr-control [&>[data-slot=input]]:pr-control'
})
</script>

<template>
  <div
    data-slot="clearable-control"
    :class="cn(
      'relative min-w-0',
      '[&>[data-slot=button]:not([data-clear-trigger])]:w-full',
      '[&>[data-slot=select-trigger]>[data-slot=select-value]]:min-w-0',
      '[&>[data-slot=select-trigger]>[data-slot=select-value]]:flex-1',
      reserveClass,
      props.class,
    )"
  >
    <slot />
    <ClearTrigger
      v-if="props.clearable"
      :disabled="props.disabled"
      :trailing-icon="props.trailingIcon"
      @clear="emit('clear')"
    />
  </div>
</template>
