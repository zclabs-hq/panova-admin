<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { InputGroupAddon } from '@panova/ui/components/ui/input-group'
import { cn } from '@panova/ui/lib/cn'
import InputGroupDivider from './InputGroupDivider.vue'

// 输入框组左侧标题：文字与占位文字同样弱化，用竖线和右侧输入或下拉分开
defineOptions({ name: 'InputGroupLabel' })

const props = defineProps<{
  /** 追加到标题附加区的样式类 */
  class?: HTMLAttributes['class']
}>()

/** 标题文字 */
defineSlots<{
  /** 标题文字，通常是字段名 */
  default?: () => unknown
}>()
</script>

<template>
  <InputGroupAddon :class="cn('shrink-0 gap-tight py-0 pr-0 pl-tight text-sm font-normal whitespace-nowrap text-muted-foreground', props.class)">
    <slot />
    <InputGroupDivider />
  </InputGroupAddon>
</template>
