<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Popover, PopoverContent, PopoverTrigger } from '@panova/ui/components/ui/popover'
import { cn } from '@panova/ui/lib/cn'
import { FloatingArrow } from '../floating-arrow'

// 点击打开的带箭头卡片，用来就地预览少量内容
defineOptions({ name: 'PeekCard' })

const props = withDefaults(defineProps<{
  /** 卡片相对触发器弹出的方向 */
  side?: 'top' | 'right' | 'bottom' | 'left'
  /** 卡片沿触发器边缘的对齐方式 */
  align?: 'start' | 'center' | 'end'
  /** 卡片与触发器之间的距离，Reka 会再加上箭头高度 */
  sideOffset?: number
  /** 追加到卡片的样式类，通常用来控制宽度和内边距 */
  class?: HTMLAttributes['class']
}>(), {
  side: 'bottom',
  align: 'center',
  sideOffset: 0,
})

/** 触发器和卡片内容 */
defineSlots<{
  /** 打开卡片的触发器，需为可聚焦元素 */
  trigger: () => unknown
  /** 卡片内容 */
  default: () => unknown
}>()

/** 卡片打开状态，调用方可据此在打开时才读取数据 */
const open = defineModel<boolean>('open', { default: false })
</script>

<template>
  <Popover v-model:open="open">
    <PopoverTrigger as-child>
      <slot name="trigger" />
    </PopoverTrigger>
    <PopoverContent
      :side="props.side"
      :align="props.align"
      :side-offset="props.sideOffset"
      :collision-padding="8"
      class="relative w-auto overflow-visible p-0"
    >
      <div :class="cn('w-72 overflow-hidden rounded-[inherit] p-base', props.class)">
        <slot />
      </div>
      <FloatingArrow kind="popover" />
    </PopoverContent>
  </Popover>
</template>
