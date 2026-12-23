<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '@panova/ui/lib/cn'

// 无预设外观的按钮：整块卡片、导航项、列表行、可点击徽标等自定义点击区域使用，只带键盘焦点环，其余外观由调用方 class 决定；常规按钮仍用 Button
defineOptions({ name: 'PlainButton' })

/** 按钮类型；默认 button，避免放在表单里时误触发提交 */
const props = withDefaults(defineProps<{
  /** 原生按钮类型 */
  type?: 'button' | 'submit' | 'reset'
  /** 追加到按钮的样式类 */
  class?: HTMLAttributes['class']
}>(), {
  type: 'button',
})

/** 按钮内容 */
defineSlots<{
  /** 按钮内的全部内容 */
  default?: () => unknown
}>()
</script>

<template>
  <button :type="props.type" :class="cn('focus-ring', props.class)">
    <slot />
  </button>
</template>
