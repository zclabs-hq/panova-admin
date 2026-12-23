<script setup lang="ts">
import type { Tone } from '@panova/ui/lib/tone'
import type { HTMLAttributes } from 'vue'
import type { NoticeBarSize, NoticeBarVariant } from './types'
import { cn } from '@panova/ui/lib/cn'
import { TONE_CLASS } from '@panova/ui/lib/tone'

// 行内提示条：按语义色调区分状态、警告与错误，无边框用于轻量提醒，细边框用于强调提醒
defineOptions({ name: 'NoticeBar' })

const props = withDefaults(defineProps<Props>(), {
  tone: 'info',
  variant: 'subtle',
  size: 'md',
  as: 'div',
})

/** 提示条内容 */
defineSlots<{
  /** 提示条主体内容 */
  default?: () => unknown
}>()

interface Props {
  /** 语义色调，复用全局色调映射 */
  tone?: Tone
  /** 外观变体：subtle 无边框浅底，bordered 细边框强调 */
  variant?: NoticeBarVariant
  /** 字号尺寸：sm 紧凑辅助提示，md 常规提示 */
  size?: NoticeBarSize
  /** 渲染元素标签 */
  as?: 'div' | 'p' | 'section'
  /** 追加或覆盖的样式类 */
  class?: HTMLAttributes['class']
}

/** 强调变体在各色调下的边框样式 */
const BORDER_CLASS: Readonly<Record<Tone, string>> = Object.freeze({
  primary: 'border border-primary/25',
  success: 'border border-success/25',
  info: 'border border-info/25',
  warning: 'border border-warning/25',
  destructive: 'border border-destructive/25',
  muted: 'border border-border',
})

/** 提示条尺寸对应的文字字号与行高 */
const SIZE_CLASS: Readonly<Record<NoticeBarSize, string>> = Object.freeze({
  sm: 'text-xs leading-relaxed',
  md: 'text-sm',
})
</script>

<template>
  <component
    :is="props.as"
    :class="cn(
      'rounded-md p-tight',
      TONE_CLASS[props.tone],
      props.variant === 'bordered' && BORDER_CLASS[props.tone],
      SIZE_CLASS[props.size],
      props.class,
    )"
  >
    <slot />
  </component>
</template>
