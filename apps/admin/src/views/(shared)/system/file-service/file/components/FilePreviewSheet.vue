<script setup lang="ts">
import type { FilePageState } from '../composables/useFilePage'
import { FileContentPreview } from '@panova/framework/components/business-file'
import { FormSheet } from '@panova/framework/components/form'
import { FILE_TYPE } from '@panova/framework/enums'
import { formatDateTime } from '@panova/framework/lib/dayjs'
import { useAuthStore } from '@panova/framework/stores/auth'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { toDisplayText } from '@panova/utils/display'
import { formatFileSize } from '@panova/utils/file'
import { useI18n } from 'vue-i18n'

// 文件图片预览抽屉
defineOptions({ name: 'FilePreviewSheet' })

const props = defineProps<{
  /** 文件管理页的状态和操作 */
  ctx: FilePageState
}>()

const { t } = useI18n()

/** 操作入口按当前身份的权限码显示 */
const authStore = useAuthStore()

/** 文件预览状态 */
const preview = props.ctx.preview
</script>

<template>
  <FormSheet
    :open="preview.open.value" :title="preview.file.value?.originalName ?? t('file.preview')"
    width="2xl" hide-footer
    @update:open="value => !value && preview.close()"
  >
    <div v-if="preview.file.value" class="grid gap-loose lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div class="col min-w-0 gap-base rounded-md bg-muted p-base" :aria-busy="preview.loading.value">
        <div v-if="preview.loading.value" role="status" class="h-64 w-full skeleton-bar">
          <span class="sr-only">{{ t('file.loading') }}</span>
        </div>
        <p v-if="preview.message.value" class="text-description-muted">
          {{ preview.message.value }}
        </p>
        <FileContentPreview v-if="preview.content.value" :file="preview.content.value" />
        <img
          v-if="preview.url.value && preview.file.value.fileType === FILE_TYPE.IMAGE"
          :src="preview.url.value" :alt="preview.file.value.originalName"
          class="max-h-[70vh] max-w-full object-contain"
        >
      </div>
      <aside class="col min-w-0 gap-base">
        <h2 class="text-title">
          {{ t('file.information') }}
        </h2>
        <dl class="col gap-tight text-sm">
          <dt class="text-muted-foreground">
            {{ t('file.name') }}
          </dt>
          <dd class="wrap-break-words">
            {{ preview.file.value.originalName }}
          </dd>
          <dt class="text-muted-foreground">
            {{ t('file.size') }}
          </dt>
          <dd>{{ formatFileSize(preview.file.value.sizeBytes) }}</dd>
          <dt class="text-muted-foreground">
            {{ t('file.uploadedAt') }}
          </dt>
          <dd>{{ formatDateTime(preview.file.value.createdAt) }}</dd>
          <dt class="text-muted-foreground">
            {{ t('file.source') }}
          </dt>
          <dd>{{ ctx.sourceLabel(preview.file.value) }}</dd>
          <dt class="text-muted-foreground">
            {{ t('file.businessNo') }}
          </dt>
          <dd class="wrap-break-words">
            {{ toDisplayText(preview.file.value.businessNo) }}
          </dd>
        </dl>
        <LoadingButton
          v-if="authStore.hasPerm('sys:file:download')"
          size="sm"
          :loading="ctx.downloading.value"
          @click="ctx.download(preview.file.value)"
        >
          {{ t('file.download') }}
        </LoadingButton>
      </aside>
    </div>
  </FormSheet>
</template>
