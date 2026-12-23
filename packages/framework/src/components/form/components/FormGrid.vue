<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '@panova/ui/lib/cn'
import { computed } from 'vue'

// 表单栅格布局：按列数排布字段，手机上自动变单列
defineOptions({ name: 'FormGrid' })

/** 页面指定目标列数，窄屏仍使用单列 */
const props = withDefaults(defineProps<Props>(), {
  columns: 2,
})

/** 按栅格排布的字段 */
defineSlots<{
  /** 表单字段，通常是多个 FormField */
  default?: () => unknown
}>()

type FormGridColumns = 1 | 2 | 3

interface Props {
  /** 栅格列数，移动端始终单列 */
  columns?: FormGridColumns
  /** 整个表单区域的额外样式类 */
  class?: HTMLAttributes['class']
}

/** 根据列数选择响应式栅格样式 */
const gridClass = computed(() => {
  const classMap: Record<FormGridColumns, string> = {
    1: 'grid grid-cols-1 gap-base',
    2: 'grid grid-cols-1 gap-base md:grid-cols-2',
    3: 'grid grid-cols-1 gap-base md:grid-cols-2 lg:grid-cols-3',
  }

  return classMap[props.columns]
})
</script>

<template>
  <div :class="cn(gridClass, props.class)">
    <slot />
  </div>
</template>
