<script setup lang="ts">
import type { Component, HTMLAttributes } from 'vue'
import { cn } from '@panova/ui/lib/cn'

// 空数据占位：没内容时显示的图标加提示文字
defineOptions({ name: 'EmptyState' })

/** 空状态图标和提示由调用方提供，占位高度默认 h-64，可用 class 覆盖 */
const props = defineProps<{
  /** 没有内容时显示的提示 */
  text: string
  /** 提示文字前的可选图标 */
  icon?: Component
  /** 追加到占位容器的样式类，可覆盖默认高度 */
  class?: HTMLAttributes['class']
}>()
</script>

<template>
  <div
    :class="
      cn(
        'row-center h-64 gap-tight rounded-lg surface-dashed text-sm',
        props.class,
      )
    "
  >
    <component :is="props.icon" v-if="props.icon" class="size-4 shrink-0" />
    <span>{{ props.text }}</span>
  </div>
</template>
