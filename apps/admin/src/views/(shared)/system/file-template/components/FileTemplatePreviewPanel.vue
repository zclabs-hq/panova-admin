<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { useFileTemplatePreview } from '../composables/useFileTemplatePreview'
import { FileWarning } from '@lucide/vue'
import { FileContentPreview } from '@panova/framework/components/business-file'
import { LoadingState } from '@panova/framework/components/feedback'
import { cn } from '@panova/ui/lib/cn'
import { useI18n } from 'vue-i18n'

// 编辑中的示例预览，可嵌在编辑区旁边或窄屏抽屉内
defineOptions({ name: 'FileTemplatePreviewPanel' })

const props = defineProps<{
  /** 预览状态 */
  preview: ReturnType<typeof useFileTemplatePreview>
  /** 追加到预览容器的样式类 */
  class?: HTMLAttributes['class']
}>()

const { t } = useI18n()
</script>

<template>
  <section :class="cn('col h-full min-h-0 min-w-0 p-base', props.class)" :aria-label="t('page.system.fileTemplate.preview')">
    <LoadingState v-if="props.preview.loading.value" :rows="4" />
    <div v-else-if="props.preview.error.value" role="alert" class="col min-h-64 flex-1 items-center justify-center gap-tight text-center">
      <FileWarning class="size-8 text-muted-foreground" aria-hidden="true" />
      <h3 class="text-title">
        {{ t('page.system.fileTemplate.previewError') }}
      </h3>
      <p class="max-w-md text-description-muted wrap-anywhere">
        {{ props.preview.error.value }}
      </p>
    </div>
    <FileContentPreview v-else-if="props.preview.file.value" :file="props.preview.file.value" fill export-preview show-html-source />
    <div v-else class="row-center min-h-64 flex-1 text-center text-description-muted">
      {{ t('page.system.fileTemplate.previewEmpty') }}
    </div>
  </section>
</template>
