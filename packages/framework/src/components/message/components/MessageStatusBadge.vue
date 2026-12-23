<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '@panova/ui/lib/cn'
import { BADGE_BASE_CLASS } from '@panova/ui/lib/tone'

// 状态徽标：按字典配置显示文案和配色，消息、投递和公告状态共用
defineOptions({ name: 'MessageStatusBadge' })

const props = defineProps<Props>()

interface Props {
  /** 状态文案，通常来自 `useDict` 的 `label()`，未知状态显示原码 */
  label: string
  /** 状态配色类名，通常来自 `useDict` 的 `colorClass()` */
  badgeClass: string
  /** 追加样式 */
  class?: HTMLAttributes['class']
}
</script>

<template>
  <span :class="cn(BADGE_BASE_CLASS, props.badgeClass, props.class)">
    {{ props.label }}
  </span>
</template>
