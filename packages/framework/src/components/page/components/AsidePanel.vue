<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '@panova/ui/lib/cn'

// 页面侧边面板：带标题栏、内容区和底部的通用卡片外壳
defineOptions({ name: 'AsidePanel' })

const props = withDefaults(defineProps<{
  /** 标题文案 */
  title?: string
  /** 标题下方的说明 */
  description?: string
  /** 整个面板的额外样式类 */
  class?: HTMLAttributes['class']
  /** 标题区域的额外样式类 */
  headerClass?: HTMLAttributes['class']
  /** 内容区域的额外样式类 */
  contentClass?: HTMLAttributes['class']
  /** 底部区域的额外样式类 */
  footerClass?: HTMLAttributes['class']
}>(), {
  title: '',
  description: '',
  headerClass: '',
  contentClass: '',
  footerClass: '',
})

/** 自定义头部、操作栏和底部只在调用方提供时显示 */
defineSlots<{
  /** 替换默认的标题和说明 */
  'header'?: () => unknown
  /** 标题栏右侧的操作按钮 */
  'actions'?: () => unknown
  /** 标题栏和内容区之间的固定内容，如搜索框 */
  'before-content'?: () => unknown
  /** 内容区，填满剩余高度并在内部滚动 */
  'default'?: () => unknown
  /** 底部区域，如分页 */
  'footer'?: () => unknown
}>()
</script>

<template>
  <section :class="cn('col h-full overflow-hidden rounded-md surface-raised', props.class)">
    <!-- 标题栏：默认显示标题加说明，也能用 header/actions 插槽自定义 -->
    <header
      v-if="props.title || $slots.header || $slots.actions"
      :class="cn('row-between shrink-0 border-b p-tight', props.headerClass)"
    >
      <slot name="header">
        <div class="col min-w-0 gap-0.5">
          <h2 class="text-title-compact">
            {{ props.title }}
          </h2>
          <p v-if="props.description" class="text-caption-muted">
            {{ props.description }}
          </p>
        </div>
      </slot>
      <slot name="actions" />
    </header>

    <slot name="before-content" />

    <!-- 中间内容区：填满剩余高度并在内部滚动 -->
    <div :class="cn('min-h-0 flex-1 overflow-y-auto px-tight pb-tight', props.contentClass)">
      <slot />
    </div>

    <!-- 底部：有 footer 插槽才出现 -->
    <footer
      v-if="$slots.footer"
      :class="cn('shrink-0 border-t px-tight py-1.5', props.footerClass)"
    >
      <slot name="footer" />
    </footer>
  </section>
</template>
