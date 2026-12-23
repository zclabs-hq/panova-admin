<script setup lang="ts">
import { CodeXml } from '@lucide/vue'
import { appEnv } from '@panova/framework/config/env'
import { useI18n } from 'vue-i18n'

// 顶栏仅在开发环境显示 DEV 标识
defineOptions({ name: 'HeaderEnv' })

const { t } = useI18n()

/** 从构建环境决定是否显示开发标识 */
const isDevelopment = appEnv.VITE_APP_ENV === 'development'
</script>

<template>
  <!-- 开发环境标识放在顶栏右侧最前，先交代环境再交代身份；不加底色，尺寸与平台标签一致；移动端只留图标，文字保留给读屏 -->
  <span
    v-if="isDevelopment"
    class="row-inline h-control shrink-0 gap-tight px-tight text-xs font-medium text-destructive"
    :title="t('shell.header.envDevelopment')"
  >
    <CodeXml class="size-3.5 shrink-0" aria-hidden="true" />
    <span class="max-md:sr-only">{{ t('shell.header.envDevelopment') }}</span>
  </span>
</template>
