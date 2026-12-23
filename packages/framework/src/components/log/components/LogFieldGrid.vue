<script setup lang="ts">
// 日志字段按两列排布，宽屏可切换为三列
defineOptions({ name: 'LogFieldGrid' })

/** 字段列数只接受两列或三列，未传时用两列 */
const props = withDefaults(defineProps<{
  /** 宽屏时展示的字段列数 */
  columns?: 2 | 3
}>(), { columns: 2 })
</script>

<template>
  <dl class="grid min-w-0 grid-cols-1 gap-tight sm:grid-cols-2" :class="props.columns === 3 && 'lg:grid-cols-3'">
    <slot />
  </dl>
</template>
