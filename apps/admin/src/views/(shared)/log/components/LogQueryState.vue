<script setup lang="ts">
import type { LogQueryViewKind } from '../shared'
import { Button } from '@panova/ui/components/ui/button'
import { useI18n } from 'vue-i18n'

// 详情、正文或堆栈的局部加载与失败提示；重试由页面的组合式函数执行
defineOptions({ name: 'LogQueryState' })

const props = defineProps<{
  /** 当前查询处于加载、失败、无权限或空结果等状态 */
  kind: LogQueryViewKind
  /** 加载中的替换文案 */
  loadingText?: string
  /** 加载失败的替换文案 */
  failedText?: string
  /** 空结果说明；未传时不显示空状态文字 */
  emptyText?: string
  /** 无查看权限时的替换文案 */
  permissionText?: string
  /** 重试按钮的替换文案 */
  retryLabel?: string
}>()

const emit = defineEmits<{
  /** 用户点击重试按钮，事件不携带参数 */
  retry: []
}>()

const { t } = useI18n()
</script>

<template>
  <p
    v-if="props.kind === 'loading'"
    class="text-description-muted"
  >
    {{ props.loadingText ?? t('common.loading') }}
  </p>
  <p
    v-else-if="props.kind === 'permission-denied'"
    class="text-description-muted"
  >
    {{ props.permissionText ?? t('page.log.permissionDenied') }}
  </p>
  <div
    v-else-if="props.kind === 'failed'"
    class="col gap-base"
  >
    <p class="text-description-muted">
      {{ props.failedText ?? t('page.log.loadFailed') }}
    </p>
    <Button
      type="button"
      size="sm"
      variant="outline"
      class="self-start"
      @click="emit('retry')"
    >
      {{ props.retryLabel ?? t('common.retry') }}
    </Button>
  </div>
  <p
    v-else-if="props.kind === 'empty' && props.emptyText"
    class="text-description-muted"
  >
    {{ props.emptyText }}
  </p>
</template>
