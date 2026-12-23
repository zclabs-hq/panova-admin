<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '@panova/ui/lib/cn'

// 页面顶部标题栏：左边标题和说明，右边放操作按钮
defineOptions({ name: 'PageTitle' })

const props = withDefaults(defineProps<{
  /** 标题文案 */
  title: string
  /** 标题下方的说明 */
  description?: string
  /** 整个标题区域的额外样式类 */
  class?: HTMLAttributes['class']
}>(), {
  description: '',
})

/** 有操作插槽时才保留标题右侧的操作区域 */
defineSlots<{
  /** 标题右侧的操作按钮 */
  actions?: () => unknown
}>()
</script>

<template>
  <header :class="cn('row-between gap-loose', props.class)">
    <div class="col min-w-0 gap-1">
      <h1 class="text-title-page">
        {{ props.title }}
      </h1>
      <p v-if="props.description" class="text-description-muted">
        {{ props.description }}
      </p>
    </div>
    <div v-if="$slots.actions" class="row shrink-0 gap-tight">
      <slot name="actions" />
    </div>
  </header>
</template>
