<script setup lang="ts">
import { ErrorState } from '@panova/framework/components/feedback'
import { useI18n } from 'vue-i18n'

// 404 未找到页
defineOptions({ name: 'Error404' })

const { t } = useI18n()
</script>

<template>
  <ErrorState code="404" :title="t('error.notFound')" :description="t('error.notFoundDesc')" />
</template>
