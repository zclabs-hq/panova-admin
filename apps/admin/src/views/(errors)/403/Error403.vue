<script setup lang="ts">
import { ErrorState } from '@panova/framework/components/feedback'
import { useI18n } from 'vue-i18n'

// 403 无权限页
defineOptions({ name: 'Error403' })

const { t } = useI18n()
</script>

<template>
  <ErrorState code="403" :title="t('error.forbidden')" :description="t('error.forbiddenDesc')" />
</template>
