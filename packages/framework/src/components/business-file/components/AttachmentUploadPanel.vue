<script setup lang="ts">
import type { AttachmentUploadEntry } from '@panova/framework/stores/background-task'
import type { Component } from 'vue'
import type { BusinessAttachmentContext } from '../useBusinessAttachment'
import { CircleCheck, CircleExclamationPoint, Clock, LoaderCircle, Upload, X } from '@lucide/vue'
import { isUploadFailed } from '@panova/framework/stores/background-task'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { InputGroupLabel, InputGroupSelect } from '@panova/ui/components/ui-ext/input-group'
import { Button } from '@panova/ui/components/ui/button'
import { InputGroup } from '@panova/ui/components/ui/input-group'
import { Progress } from '@panova/ui/components/ui/progress'
import { Skeleton } from '@panova/ui/components/ui/skeleton'
import { cn } from '@panova/ui/lib/cn'
import { TONE_CLASS } from '@panova/ui/lib/tone'
import { DISPLAY_META_SEPARATOR, joinDisplayParts } from '@panova/utils/display'
import { formatFileSize } from '@panova/utils/file'
import { unrefElement, useDropZone, useFileDialog } from '@vueuse/core'
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { getFileExtensionIcon } from '../utils/file-appearance'

/** 附件弹框左栏接收的参数 */
interface Props {
  /** 附件弹框的状态和操作 */
  ctx: BusinessAttachmentContext
}

// 附件弹框左栏：附件类型、拖拽区、待上传列表和上传队列；拖入或选择的文件先进待上传列表，点“开始上传”才上传
defineOptions({ name: 'AttachmentUploadPanel' })

const props = defineProps<Props>()

const { t } = useI18n()

const dropZone = useTemplateRef('dropZone')

/** 上传中和等待确认的转圈图标 */
const UPLOADING_ICON_CLASS = 'animate-spin text-primary motion-reduce:animate-none'

/** 附件类型下拉项 */
const categoryOptions = computed(() => props.ctx.categories.value.map(category => ({
  label: category.displayName,
  value: category.name,
})))

/** 队列底部的状态汇总，只列出数量不为零的状态 */
const queueSummary = computed(() => {
  const counts = props.ctx.uploadCounts.value

  return [
    counts.done && t('file.attachment.queue.summaryDone', { count: counts.done }),
    counts.active && t('file.attachment.queue.summaryActive', { count: counts.active }),
    counts.waiting && t('file.attachment.queue.summaryWaiting', { count: counts.waiting }),
    counts.failed && t('file.attachment.queue.summaryFailed', { count: counts.failed }),
  ].filter(Boolean).join(DISPLAY_META_SEPARATOR)
})

/** 拖入的文件加入待上传列表 */
const { isOverDropZone } = useDropZone(() => {
  const element = unrefElement(dropZone)

  return element instanceof HTMLElement
    ? element
    : null
}, {
  multiple: true,
  onDrop: (dropped) => {
    if (dropped?.length)
      props.ctx.addPending(dropped)
  },
})

/** 点击拖拽区时打开系统文件选择，选中的文件加入待上传列表 */
const { open: openFileDialog, onChange: onFilesSelected } = useFileDialog({ multiple: true, reset: true })

onFilesSelected((selected) => {
  if (selected?.length)
    props.ctx.addPending(Array.from(selected))
})

/**
 * 更新新上传文件的附件类型，清除时不分类
 * @param value 下拉选中的值
 */
function handleCategoryChange(value: unknown) {
  props.ctx.setUploadCategory(typeof value === 'string' && value
    ? value
    : undefined)
}

/** 队列中一个文件的状态显示 */
interface UploadStatusView {
  /** 状态图标 */
  icon: Component
  /** 图标颜色：进行中使用主题色，失败使用错误状态色 */
  iconClass: string
  /** 状态说明 */
  text: string
}

/**
 * 队列中一个文件的状态图标、颜色和说明
 *
 * @param entry 队列中的文件
 * @returns 状态显示
 */
function getUploadStatusView(entry: AttachmentUploadEntry): UploadStatusView {
  if (isUploadFailed(entry)) {
    return { icon: CircleExclamationPoint, iconClass: 'text-destructive', text: entry.reason ?? t('task.upload.networkFailed') }
  }
  switch (entry.status) {
    case 'waiting':
      return {
        icon: Clock,
        iconClass: 'text-muted-foreground',
        text: joinDisplayParts([
          t('file.attachment.queue.waiting'),
          formatFileSize(entry.file.size),
        ]),
      }
    case 'done':
      return {
        icon: CircleCheck,
        iconClass: 'text-muted-foreground',
        text: joinDisplayParts([
          t('file.attachment.queue.done'),
          formatFileSize(entry.file.size),
        ]),
      }
    case 'confirming':
      return {
        icon: LoaderCircle,
        iconClass: UPLOADING_ICON_CLASS,
        text: t('file.attachment.queue.confirming'),
      }
    default:
      return { icon: LoaderCircle, iconClass: UPLOADING_ICON_CLASS, text: `${entry.percent}%` }
  }
}

/** 上传队列每一行：文件、是否失败和状态显示，模板里每行只算一次 */
const uploadRows = computed(() => props.ctx.uploads.value.map(entry => ({
  entry,
  failed: isUploadFailed(entry),
  view: getUploadStatusView(entry),
})))
</script>

<template>
  <!-- 顶部两行与右栏同用 gap-tight，附件类型行对齐页签行，拖拽区对齐搜索框；与下方列表之间用 base -->
  <div class="col min-h-0 gap-base">
    <div class="col gap-tight">
      <!-- 附件类型读取中先占位，读完后下拉出现时拖拽区不被推动 -->
      <Skeleton v-if="props.ctx.optionsQuery.isPending.value" class="h-control w-full" />
      <InputGroup v-else-if="categoryOptions.length">
        <InputGroupLabel>{{ t('file.attachment.categoryPlaceholder') }}</InputGroupLabel>
        <InputGroupSelect
          :model-value="props.ctx.uploadCategory.value ?? ''"
          :options="categoryOptions"
          :placeholder="t('file.attachment.uncategorized')"
          :aria-label="t('file.attachment.categoryPlaceholder')"
          @update:model-value="handleCategoryChange"
        />
      </InputGroup>

      <Button
        ref="dropZone"
        type="button"
        variant="outline"
        :disabled="!props.ctx.optionsQuery.data.value"
        :class="cn(
          'h-auto w-full flex-col gap-tight border-dashed p-base text-center font-normal whitespace-normal',
          props.ctx.pendingFiles.value.length === 0 && props.ctx.uploads.value.length === 0 && 'flex-1',
          isOverDropZone && 'border-primary bg-primary/5 dark:border-primary dark:bg-primary/10',
        )"
        @click="openFileDialog()"
      >
        <span
          :class="cn(
            'row-center size-10 shrink-0 rounded-full transition-colors',
            isOverDropZone ? 'bg-primary text-primary-foreground' : TONE_CLASS.primary,
          )"
        >
          <Upload class="size-5" aria-hidden="true" />
        </span>
        <span v-if="isOverDropZone" class="text-sm">{{ t('file.attachment.dropRelease') }}</span>
        <span v-else class="text-sm">
          {{ t('file.attachment.dropHint') }}<span class="font-medium text-primary">{{ t('file.attachment.chooseFile') }}</span>
        </span>
        <span class="text-caption-muted text-balance">{{ props.ctx.uploadRule.value }}</span>
      </Button>
    </div>

    <div v-if="props.ctx.pendingFiles.value.length" class="col min-h-0 flex-1 gap-tight">
      <div class="row-between gap-tight">
        <span class="text-title-compact">{{ t('file.attachment.pending.title') }}</span>
        <Button variant="ghost" size="sm" class="h-control-tight text-xs text-muted-foreground" @click="props.ctx.clearPending()">
          {{ t('common.clear') }}
        </Button>
      </div>
      <ul class="col scroll-y-fill gap-1">
        <li v-for="pending in props.ctx.pendingFiles.value" :key="pending.key" class="group row gap-tight rounded-md p-tight hover:bg-accent">
          <component :is="getFileExtensionIcon(pending.file.name)" class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span class="min-w-0 flex-1 truncate text-sm" :title="pending.file.name">{{ pending.file.name }}</span>
          <span class="shrink-0 text-caption-muted">{{ formatFileSize(pending.file.size) }}</span>
          <div class="row-hover-actions">
            <ActionIconButton :label="t('file.attachment.queue.remove')" @click="props.ctx.removePending(pending.key)">
              <X aria-hidden="true" />
            </ActionIconButton>
          </div>
        </li>
      </ul>
      <div class="row-between gap-tight border-t divider-soft pt-tight">
        <span class="min-w-0 truncate text-caption-muted">
          {{ joinDisplayParts([t('file.fileCount', { count: props.ctx.pendingFiles.value.length }), formatFileSize(props.ctx.pendingSize.value)]) }}
        </span>
        <Button size="sm" class="h-control-tight shrink-0 text-xs" :disabled="!props.ctx.optionsQuery.data.value" @click="props.ctx.startUpload()">
          <Upload class="size-3.5" aria-hidden="true" />
          {{ t('file.attachment.pending.start') }}
        </Button>
      </div>
    </div>

    <div v-if="props.ctx.uploads.value.length" class="col min-h-0 flex-1 gap-tight">
      <div class="row-between gap-tight">
        <span class="text-title-compact">{{ t('file.attachment.queue.title') }}</span>
        <Button
          v-if="props.ctx.uploadCounts.value.done"
          variant="ghost"
          size="sm"
          class="h-control-tight text-xs text-muted-foreground"
          @click="props.ctx.clearDoneUploads()"
        >
          {{ t('file.attachment.queue.clearDone') }}
        </Button>
      </div>
      <ul class="col scroll-y-fill gap-1">
        <li v-for="{ entry, failed, view } in uploadRows" :key="entry.key" class="flex items-start gap-tight rounded-md p-tight hover:bg-accent">
          <component :is="view.icon" :class="cn('mt-0.5 size-4 shrink-0', view.iconClass)" aria-hidden="true" />
          <div class="col min-w-0 flex-1 gap-1">
            <span class="truncate text-sm" :title="entry.file.name">{{ entry.file.name }}</span>
            <div v-if="entry.status === 'uploading'" class="row gap-tight">
              <Progress :model-value="entry.percent" class="h-1.5 flex-1" />
              <span class="w-10 shrink-0 text-right text-caption-muted">{{ entry.percent }}%</span>
            </div>
            <span
              v-else
              :class="cn(
                'truncate text-xs',
                failed ? 'text-destructive' : 'text-muted-foreground',
              )"
            >
              {{ view.text }}
            </span>
          </div>
          <div v-if="failed" class="row shrink-0 gap-tight">
            <Button
              v-if="entry.status === 'failed'"
              variant="ghost"
              size="sm"
              class="h-control-tight text-xs"
              @click="props.ctx.retryUpload(entry.key)"
            >
              {{ t('common.retry') }}
            </Button>
            <Button variant="ghost" size="sm" class="h-control-tight text-xs text-muted-foreground" @click="props.ctx.removeUpload(entry.key)">
              {{ t('file.attachment.queue.remove') }}
            </Button>
          </div>
        </li>
      </ul>
      <div class="row-between gap-tight border-t divider-soft pt-tight">
        <span class="min-w-0 truncate text-caption-muted">{{ queueSummary }}</span>
        <Button
          v-if="props.ctx.uploading.value"
          variant="ghost"
          size="sm"
          class="h-control-tight shrink-0 text-xs"
          @click="props.ctx.cancelUploads()"
        >
          {{ t('file.attachment.queue.cancelAll') }}
        </Button>
      </div>
    </div>
  </div>
</template>
