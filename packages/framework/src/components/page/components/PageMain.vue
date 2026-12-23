<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '@panova/ui/lib/cn'

// 页面主体容器，统一骨架内边距和滚动
defineOptions({ name: 'PageMain' })

const props = withDefaults(
  defineProps<{
    /** 固定在页面骨架中并让内部内容自行滚动 */
    fixed?: boolean
    /** 附加到主容器的样式类 */
    class?: HTMLAttributes['class']
  }>(),
  {
    fixed: true,
  },
)
</script>

<template>
  <main
    :class="
      cn(
        'flex-1 p-tight',
        props.fixed ? 'col overflow-hidden' : 'overflow-auto',
        props.class,
      )
    "
  >
    <slot />
  </main>
</template>
