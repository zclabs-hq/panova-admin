<script setup lang="ts">
import LogJsonText from './LogJsonText.vue'

// 在详情标签页展示日志上下文
defineOptions({ name: 'LogContextView' })

const props = withDefaults(defineProps<{
  /** 待展示或检查的日志原文 */
  raw?: Nullable<string>
}>(), {
  raw: '',
})
</script>

<template>
  <LogJsonText :raw="props.raw" />
</template>
