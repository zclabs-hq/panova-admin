<script setup lang="ts">
import { BizError } from '@panova/framework/service/request-error'
import { Button } from '@panova/ui/components/ui/button'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 操作记录读取失败的提示：业务错误显示后端返回的原因，不提供重试；网络错误和服务器错误显示加载失败，可以重试
defineOptions({ name: 'OperationLoadFailure' })

const props = defineProps<{
  /** 查询抛出的错误 */
  error: unknown
}>()

const emit = defineEmits<{
  /** 用户点击重试 */
  retry: []
}>()

const { t } = useI18n()

/** 业务码以 4 开头时显示不可重试的业务失败，其余按加载失败处理 */
const businessMessage = computed(() => props.error instanceof BizError && props.error.code >= 40000 && props.error.code < 50000
  ? props.error.message
  : null)
</script>

<template>
  <div class="col items-start gap-base">
    <p class="text-description-muted">
      {{ businessMessage ?? t('page.log.loadFailed') }}
    </p>
    <Button v-if="businessMessage == null" variant="outline" size="sm" @click="emit('retry')">
      {{ t('common.retry') }}
    </Button>
  </div>
</template>
