<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '@panova/ui/lib/cn'

// 表单分区：用主色竖条和标题把一组字段归到一块
defineOptions({ name: 'FormSection' })

const props = withDefaults(defineProps<Props>(), {
  description: '',
})

/** 分区内容与标题右侧的状态、操作分别由插槽提供 */
defineSlots<{
  /** 分区内的字段或说明 */
  default?: () => unknown
  /** 标题右侧的状态和操作 */
  actions?: () => unknown
}>()

interface Props {
  /** 分区标题 */
  title: string
  /** 分区说明 */
  description?: string
  /** 整个分组的额外样式类 */
  class?: HTMLAttributes['class']
  /** 内容区域的额外样式类 */
  contentClass?: HTMLAttributes['class']
}
</script>

<template>
  <section :class="cn('col gap-base', props.class)">
    <header class="row shrink-0 gap-tight">
      <span class="h-3.5 w-0.75 shrink-0 rounded-full bg-primary" aria-hidden="true" />
      <h3 class="shrink-0 text-title-compact">
        {{ props.title }}
      </h3>
      <!-- 说明较长时在标题右侧换行，不把弹层撑出横向滚动 -->
      <p v-if="props.description" class="min-w-0 text-caption-muted">
        {{ props.description }}
      </p>
      <div v-if="$slots.actions" class="ml-auto row shrink-0 gap-tight">
        <slot name="actions" />
      </div>
    </header>
    <div :class="cn('col gap-base', props.contentClass)">
      <slot />
    </div>
  </section>
</template>
