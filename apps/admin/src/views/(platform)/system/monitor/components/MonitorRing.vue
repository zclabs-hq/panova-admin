<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { MonitorRingTone } from '../shared'
import { cn } from '@panova/ui/lib/cn'

// 环形占比图，圆心放图标或数值
defineOptions({ name: 'MonitorRing' })

const props = withDefaults(defineProps<{
  /** 占比，0 到 100 */
  percent: number
  /** 圆环颜色 */
  tone?: MonitorRingTone
  /** 决定尺寸的样式类 */
  class?: HTMLAttributes['class']
}>(), {
  tone: 'normal',
})

/** 圆心内容 */
defineSlots<{
  /** 圆心显示的图标或数值 */
  default?: () => unknown
}>()

/** 各颜色对应的描边样式 */
const TONE_CLASSES: Readonly<Record<MonitorRingTone, string>> = Object.freeze({
  normal: 'stroke-chart-1',
  destructive: 'stroke-destructive',
  muted: 'stroke-muted-foreground',
})
</script>

<template>
  <span :class="cn('relative block shrink-0', props.class)">
    <svg class="size-full -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
      <circle class="stroke-muted" cx="50" cy="50" r="42" fill="none" stroke-width="9" />
      <circle
        v-if="props.percent > 0"
        :class="TONE_CLASSES[props.tone]"
        cx="50"
        cy="50"
        r="42"
        fill="none"
        stroke-width="9"
        stroke-linecap="round"
        pathLength="100"
        :stroke-dasharray="`${props.percent} 100`"
      />
    </svg>
    <span class="absolute inset-0 row-center">
      <slot />
    </span>
  </span>
</template>
