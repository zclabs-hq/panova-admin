<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '@panova/ui/lib/cn'

// 输入框组分隔竖线：界定左右两段（标题/字段下拉 与 输入/筛选）；两侧间距由相邻控件统一的 8px 内边距决定，竖线自身不带外边距
defineOptions({ name: 'InputGroupDivider' })

const props = defineProps<{
  /** 追加到分隔线节点的样式类 */
  class?: HTMLAttributes['class']
}>()
</script>

<template>
  <span aria-hidden="true" :class="cn('h-4 w-px shrink-0 self-center bg-border', props.class)" />
</template>
