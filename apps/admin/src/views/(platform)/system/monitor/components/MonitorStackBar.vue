<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '@panova/ui/lib/cn'

// 一到两段的横向占比条
defineOptions({ name: 'MonitorStackBar' })

const props = withDefaults(defineProps<{
  /** 第一段占比，0 到 100 */
  first: number
  /** 第二段占比，0 到 100 */
  second?: number
  /** 第一段颜色 */
  firstClass?: string
  /** 底色 */
  trackClass?: string
  /** 决定高度的样式类 */
  class?: HTMLAttributes['class']
}>(), {
  second: 0,
  firstClass: 'bg-chart-1',
  trackClass: 'bg-muted',
})
</script>

<template>
  <span :class="cn('row overflow-hidden rounded-full', props.trackClass, props.class)" aria-hidden="true">
    <span class="h-full" :class="props.firstClass" :style="{ width: `${props.first}%` }" />
    <span class="h-full bg-chart-1/30" :style="{ width: `${props.second}%` }" />
  </span>
</template>
