<script setup lang="ts">
import { Info } from '@lucide/vue'
import { Button } from '@panova/ui/components/ui/button'
import { useI18n } from 'vue-i18n'

// 新版本提示，仅在用户确认后刷新页面
defineOptions({ name: 'AppUpdateNotice', inheritAttrs: false })

const props = defineProps<{
  /** 新旧版本号相同时省略 */
  version?: string
}>()

const emit = defineEmits<{
  /** 点击“稍后”时通知 Sonner 关闭提示 */
  closeToast: []
}>()

const { t } = useI18n()

/** 重新加载页面，使用最新的前端资源 */
function refresh() {
  window.location.reload()
}
</script>

<template>
  <div class="row gap-base px-base py-tight font-sans text-sm">
    <div class="row min-w-0 gap-tight font-medium">
      <Info class="size-4 shrink-0 text-info" aria-hidden="true" />
      <span class="min-w-0 wrap-anywhere">
        {{ props.version ? t('shell.appUpdate.availableWithVersion', { version: props.version }) : t('shell.appUpdate.available') }}
      </span>
    </div>
    <div class="ml-auto row shrink-0 gap-tight">
      <Button size="sm" variant="ghost" class="text-muted-foreground" @click="emit('closeToast')">
        {{ t('shell.appUpdate.later') }}
      </Button>
      <Button size="sm" @click="refresh">
        {{ t('common.refresh') }}
      </Button>
    </div>
  </div>
</template>
