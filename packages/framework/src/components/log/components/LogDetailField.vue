<script setup lang="ts">
// 统一日志详情字段的标签与内容布局
defineOptions({ name: 'LogDetailField' })

const props = defineProps<{
  /** 字段名称 */
  label: string
}>()
</script>

<template>
  <div class="col min-w-0 gap-1">
    <dt class="text-caption-muted">
      {{ props.label }}
    </dt>
    <dd class="row min-h-control min-w-0 text-sm wrap-anywhere">
      <slot />
    </dd>
  </div>
</template>
