<script setup lang="ts">
import type { UseJobOverviewReturn } from '../composables/useJobOverview'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { NoticeBar } from '@panova/ui/components/ui-ext/notice-bar'
import { useI18n } from 'vue-i18n'

// 概览查询失败时保留明确的重试入口
defineOptions({ name: 'OverviewFailure' })

const props = defineProps<{
  /** 当前概览查询状态 */
  ctx: UseJobOverviewReturn
}>()

const { t } = useI18n()
</script>

<template>
  <NoticeBar as="section" role="alert" tone="destructive" variant="bordered" class="row-between flex-wrap gap-base rounded-lg p-loose">
    <p class="text-sm text-destructive">
      {{ t('http.operationFailed') }}
    </p>
    <LoadingButton variant="outline" size="sm" :loading="props.ctx.loading.value" @click="props.ctx.refresh">
      {{ t('common.retry') }}
    </LoadingButton>
  </NoticeBar>
</template>
