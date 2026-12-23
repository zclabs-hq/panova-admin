<script setup lang="ts">
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { NoticeBar } from '@panova/ui/components/ui-ext/notice-bar'
import { useI18n } from 'vue-i18n'

// 在读取失败的位置显示提示和重试入口
defineOptions({ name: 'LoadFailure' })

const props = defineProps<{
  /** 说明哪些内容读取失败 */
  message?: string
  /** 正在重试时防止重复点击 */
  retrying?: boolean
}>()

const emit = defineEmits<{
  /** 用户请求重新读取 */
  retry: []
}>()

const { t } = useI18n()
</script>

<template>
  <NoticeBar tone="destructive" variant="bordered" class="row flex-wrap gap-tight">
    <span role="status">{{ props.message ?? t('common.loadFailed') }}</span>
    <LoadingButton variant="outline" :loading="props.retrying" @click="emit('retry')">
      {{ t('common.retry') }}
    </LoadingButton>
  </NoticeBar>
</template>
