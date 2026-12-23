<script setup lang="ts">
import type { BusinessAttachmentContext } from '../useBusinessAttachment'
import { LoadingState } from '@panova/framework/components/feedback'
import { ConfirmDialog, FormDialog, FormSheet } from '@panova/framework/components/form'
import { NoticeBar } from '@panova/ui/components/ui-ext/notice-bar'
import { Button } from '@panova/ui/components/ui/button'
import { toast } from '@panova/ui/lib/toast'
import { joinDisplayParts } from '@panova/utils/display'
import { computed, defineAsyncComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import AttachmentFileBrowser from './AttachmentFileBrowser.vue'
import AttachmentUploadPanel from './AttachmentUploadPanel.vue'

// 单据附件弹框：左栏上传，右栏列表；上传和打包下载记为后台任务，关闭弹框后在右上角任务入口继续
defineOptions({ name: 'BusinessAttachmentDialog' })

const props = defineProps<Props>()

/** 打开 Office、网页或 PDF 原件时加载 */
const FileContentPreview = defineAsyncComponent(() => import('./FileContentPreview.vue'))

/** 业务页面传给附件弹框的参数 */
interface Props {
  /** 业务页面创建的附件列表、上传队列和操作方法 */
  ctx: BusinessAttachmentContext
}

const { t } = useI18n()

/** 关闭弹框时取消下载并清理缓存，上传继续 */
const dialogOpen = computed({
  get: () => props.ctx.open.value,
  set: (value) => {
    if (!value)
      props.ctx.close()
  },
})

/** 标题下方显示单号，附件加载完成后补充数量；两者都没有时显示附件标题 */
const description = computed(() => {
  const no = props.ctx.owner.value?.no ?? ''

  const summary = props.ctx.query.data.value
    ? t('file.attachment.summary', { count: props.ctx.files.value.length })
    : ''

  return joinDisplayParts([no, summary]) || t('file.attachment.title')
})

/** 关闭弹框让上传在后台继续，进度转到右上角任务入口 */
function uploadInBackground() {
  props.ctx.close()
  toast.info(t('file.attachment.backgroundHint'))
}
</script>

<template>
  <FormDialog
    v-model:open="dialogOpen"
    :title="t('file.attachment.title')"
    :description="description"
    :width="props.ctx.canUpload.value ? '2xl' : 'xl'"
    :auto-focus="false"
    hide-footer
    content-class="p-base"
  >
    <template #header-actions>
      <Button
        v-if="props.ctx.uploading.value"
        variant="ghost"
        size="sm"
        class="h-control-tight text-xs"
        @click="uploadInBackground"
      >
        {{ t('file.attachment.uploadInBackground') }}
      </Button>
    </template>

    <div :class="props.ctx.canUpload.value ? 'grid gap-base md:grid-cols-[18rem_minmax(0,1fr)]' : 'col'">
      <AttachmentUploadPanel v-if="props.ctx.canUpload.value" :ctx="props.ctx" class="md:h-[min(40rem,calc(85vh-8rem))]" />
      <AttachmentFileBrowser :ctx="props.ctx" />
    </div>
  </FormDialog>
  <FormSheet
    :open="props.ctx.preview.open.value"
    :title="props.ctx.preview.file.value?.originalName ?? t('file.preview')"
    width="2xl"
    hide-footer
    @update:open="value => !value && props.ctx.preview.close()"
  >
    <LoadingState v-if="props.ctx.preview.loading.value" kind="list" />
    <NoticeBar v-if="props.ctx.preview.message.value" as="p" role="alert" tone="destructive" variant="bordered">
      {{ props.ctx.preview.message.value }}
    </NoticeBar>
    <img
      v-if="props.ctx.preview.url.value"
      :src="props.ctx.preview.url.value"
      :alt="props.ctx.preview.file.value?.originalName"
      class="max-h-[70vh] max-w-full object-contain"
    >
    <FileContentPreview v-if="props.ctx.preview.content.value" :file="props.ctx.preview.content.value" />
    <template #header-actions>
      <Button
        v-if="props.ctx.preview.file.value"
        size="sm"
        variant="outline"
        @click="props.ctx.download(props.ctx.preview.file.value)"
      >
        {{ t('file.download') }}
      </Button>
    </template>
  </FormSheet>
  <ConfirmDialog :ctx="props.ctx.remove.dialog" :title="t('common.delete')" />
</template>
