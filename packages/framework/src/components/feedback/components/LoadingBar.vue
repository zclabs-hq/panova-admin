<script setup lang="ts">
import { useI18n } from 'vue-i18n'

// 容器顶部的细进度条，用于刷新表格、切换页面等保留旧内容的加载过程；父元素需要 relative 定位
defineOptions({ name: 'LoadingBar' })

const { t } = useI18n()
</script>

<template>
  <!-- 延迟显示，避免快速加载时闪烁；颜色跟随主题主色 -->
  <div role="status" class="absolute inset-x-0 top-0 z-40 h-0.5 animate-delayed-fade-in overflow-hidden">
    <span class="sr-only">{{ t('common.loading') }}</span>
    <div aria-hidden="true" class="h-full w-1/3 bg-primary motion-safe:animate-progress-indeterminate motion-reduce:w-full motion-reduce:opacity-60" />
  </div>
</template>
