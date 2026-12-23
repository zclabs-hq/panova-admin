<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { EmptyState, LoadFailure, LoadingState } from '@panova/framework/components/feedback'
import { cn } from '@panova/ui/lib/cn'

// 工作台卡片外壳：标题区，以及加载、读取失败和无数据三种状态
defineOptions({ name: 'DashboardWidgetCard' })

const props = defineProps<Props>()

const emit = defineEmits<{
  /** 用户在读取失败后点击重试 */
  retry: []
}>()

/** 卡片内容与标题区右侧操作两个插槽 */
defineSlots<{
  /** 正常状态下的卡片内容 */
  default: () => unknown
  /** 标题右侧的操作，如跳转入口 */
  actions?: () => unknown
}>()

interface Props {
  /** 卡片标题 */
  title: string
  /** 标题下方的一句说明 */
  description?: string
  /** 首次读取中，显示骨架 */
  loading?: boolean
  /** 读取失败，显示失败提示和重试 */
  error?: boolean
  /** 失败提示，不传时使用通用文案 */
  errorMessage?: string
  /** 正在重试，防止重复点击 */
  retrying?: boolean
  /** 读取成功但没有数据时显示的提示，不传则直接渲染内容 */
  emptyText?: string
  /** 追加到卡片容器的样式类 */
  class?: HTMLAttributes['class']
}
</script>

<template>
  <section :class="cn('display-card gap-base', props.class)">
    <div class="row-between gap-tight">
      <div class="col min-w-0 gap-0.5">
        <h3 class="truncate text-title">
          {{ props.title }}
        </h3>
        <p v-if="props.description" class="text-caption-muted">
          {{ props.description }}
        </p>
      </div>
      <slot name="actions" />
    </div>

    <LoadingState v-if="props.loading" :rows="3" />
    <LoadFailure
      v-else-if="props.error"
      :message="props.errorMessage"
      :retrying="props.retrying"
      @retry="emit('retry')"
    />
    <EmptyState v-else-if="props.emptyText" :text="props.emptyText" class="h-40" />
    <slot v-else />
  </section>
</template>
