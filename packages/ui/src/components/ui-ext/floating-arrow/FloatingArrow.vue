<script setup lang="ts">
import { DropdownMenuArrow, PopoverArrow } from 'reka-ui'
import { computed } from 'vue'

// 浮层边缘的箭头，只能放在对应浮层的 Content 内
defineOptions({ name: 'FloatingArrow' })

const props = defineProps<{
  /** 浮层种类，Reka 的箭头部件只认自己浮层的 Content */
  kind: 'popover' | 'dropdown-menu'
}>()

/** 与浮层种类对应的箭头部件 */
const arrow = computed(() => props.kind === 'popover'
  ? PopoverArrow
  : DropdownMenuArrow)
</script>

<template>
  <!-- 沿用 Tooltip 的旋转方块；Reka 按弹出方向旋转外层，这里只按浮层在上方写，右、下两边衔接浮层边框 -->
  <component
    :is="arrow"
    class="z-50 size-2.5 -translate-y-1/2 rotate-45 rounded-[2px] border-r border-b bg-popover fill-popover"
  />
</template>
