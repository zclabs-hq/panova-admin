<script setup lang="ts">
import type { SystemTaskResult } from '@panova/framework/service/api'
import type { AttachmentUploadProgress } from '@panova/framework/stores/background-task'
import { X } from '@lucide/vue'
import { useDict } from '@panova/framework/composables/useDict'
import { MINUTE_MS } from '@panova/framework/constants'
import { DICT_TYPE, hasTaskFailure, isTaskActive, TASK_STATUS } from '@panova/framework/enums'
import { dayjs, formatDurationFromMinutes } from '@panova/framework/lib/dayjs'
import {
  canDownloadTaskResult,
  canDownloadTaskSource,
  isImportTask,
  taskCategoryIcon,
  taskTitleOf,
} from '@panova/framework/stores/background-task'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { Button } from '@panova/ui/components/ui/button'
import { Progress } from '@panova/ui/components/ui/progress'
import { cn } from '@panova/ui/lib/cn'
import { TONE_CLASS } from '@panova/ui/lib/tone'
import { joinDisplayParts } from '@panova/utils/display'
import { useIntervalFn, useNow } from '@vueuse/core'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 显示任务进度和结果，按任务状态提供查看详情、取消、下载、重试和清除操作
defineOptions({ name: 'TaskRecord' })

const props = withDefaults(defineProps<{
  /** 后端任务记录 */
  task: SystemTaskResult
  /** 本页发起的上传在内存中的进度，其他任务为空 */
  progress?: AttachmentUploadProgress
  /** 本页发起的上传中有可以重试的文件 */
  retryable?: boolean
  /** 正在下载结果文件 */
  downloading?: boolean
  /** 正在下载导入上传的工作簿 */
  downloadingSource?: boolean
}>(), {
  retryable: false,
  downloading: false,
  downloadingSource: false,
})

const emit = defineEmits<{
  /** 取消进行中的任务 */
  cancel: []
  /** 清除已结束的任务 */
  clear: []
  /** 下载结果文件：打包成品、导出成品或导入的错误文件 */
  download: []
  /** 下载导入上传的工作簿 */
  downloadSource: []
  /** 打开任务详情抽屉 */
  inspect: []
  /** 重新上传失败的文件 */
  retry: []
}>()

const { t } = useI18n()

/** 任务状态字典 */
const statusDict = useDict(DICT_TYPE.TASK_STATUS)

/** 任务还在进行 */
const active = computed(() => isTaskActive(props.task.status))

/** 导入任务另有原工作簿，结果文件是错误文件 */
const importing = computed(() => isImportTask(props.task))

/** 左侧图标按任务分类与类型区分 */
const icon = computed(() => taskCategoryIcon(props.task))

/** 左侧图标的底色：进行中使用主题色，失败使用错误状态色 */
const iconToneClass = computed(() => {
  if (active.value) {
    return TONE_CLASS.primary
  }
  return hasTaskFailure(props.task)
    ? TONE_CLASS.destructive
    : TONE_CLASS.muted
})

/** 优先显示任务标题，缺失时使用任务类型名称和单号 */
const title = computed(() => joinDisplayParts([
  taskTitleOf(props.task),
  props.task.title ? null : props.task.businessNo,
]))

/** 进度：本页上传按字节，其他任务按已处理的文件数 */
const percent = computed(() => {
  if (props.progress) {
    return props.progress.percent
  }
  return props.task.total > 0
    ? Math.round((props.task.succeeded + props.task.failed) / props.task.total * 100)
    : 0
})

/** 剩余下载时间精确到分钟，面板打开期间每分钟刷新一次 */
const now = useNow({
  scheduler: update => useIntervalFn(update, MINUTE_MS),
})

/** 结果文件剩余的可下载时间，已过期或没有到期时间时为空 */
const remaining = computed(() => {
  if (!props.task.hasResultFile || !props.task.expiresAt || props.task.status === TASK_STATUS.EXPIRED) {
    return ''
  }

  const minutes = dayjs(props.task.expiresAt).diff(now.value, 'minute')

  return minutes > 0
    ? t('task.panel.remaining', {
        time: formatDurationFromMinutes(minutes),
      })
    : ''
})

/** 允许下载成品或错误文件 */
const downloadable = computed(() => canDownloadTaskResult(props.task, now.value))

/** 允许下载源文件 */
const sourceDownloadable = computed(() => canDownloadTaskSource(props.task))

/** 已结束任务的结果说明 */
const summary = computed(() => {
  if (props.task.status === TASK_STATUS.FAILED && props.task.errorMessage) {
    return props.task.errorMessage
  }

  const statusLabel = statusDict.label(props.task.status)

  // 一个文件都没处理时只显示状态
  if (props.task.succeeded + props.task.failed === 0) {
    return statusLabel
  }

  const counts = props.task.failed > 0
    ? t('task.panel.resultWithFailed', { succeeded: props.task.succeeded, failed: props.task.failed })
    : t('task.panel.result', { succeeded: props.task.succeeded })

  // 取消和过期的任务在数量前标出状态，避免看成正常完成
  return props.task.status === TASK_STATUS.CANCELLED || props.task.status === TASK_STATUS.EXPIRED
    ? joinDisplayParts([statusLabel, counts])
    : counts
})
</script>

<template>
  <div class="flex items-start gap-tight rounded-md p-tight hover:bg-accent">
    <span :class="cn('row-center size-control shrink-0 rounded-md', iconToneClass)">
      <component :is="icon" class="size-4" aria-hidden="true" />
    </span>
    <div class="col min-w-0 flex-1 gap-1">
      <div class="row-between gap-tight">
        <span class="min-w-0 truncate text-sm font-medium" :title="title">{{ title }}</span>
        <span v-if="active" class="shrink-0 text-caption-muted">{{ percent }}%</span>
        <ActionIconButton v-else :label="t('common.clear')" @click="emit('clear')">
          <X aria-hidden="true" />
        </ActionIconButton>
      </div>

      <!-- 进行中：进度条、当前文件和取消 -->
      <template v-if="active">
        <Progress :model-value="percent" class="h-1.5" />
        <div class="row-between gap-tight">
          <span class="min-w-0 truncate text-caption-muted">
            {{ props.progress?.current ?? statusDict.label(props.task.status) }}
          </span>
          <Button variant="ghost" size="sm" class="h-control-tight shrink-0 text-xs text-muted-foreground" @click="emit('cancel')">
            {{ t('common.cancel') }}
          </Button>
        </div>
      </template>

      <!-- 已结束：结果说明和对应操作，打包结果优先下载 -->
      <template v-else>
        <div class="row-between flex-wrap gap-tight">
          <div class="col min-w-28 flex-1 gap-0.5">
            <span :class="cn('truncate text-xs', statusDict.textClass(props.task.status))">
              {{ summary }}
            </span>
            <span v-if="remaining" class="truncate text-caption-muted">{{ remaining }}</span>
          </div>
          <div class="row max-w-full flex-wrap gap-tight">
            <LoadingButton
              v-if="sourceDownloadable"
              variant="outline"
              size="sm"
              class="h-control-tight text-xs [&>svg]:size-3.5"
              :loading="props.downloadingSource"
              @click="emit('downloadSource')"
            >
              {{ t('task.panel.sourceFile') }}
            </LoadingButton>
            <LoadingButton
              v-if="downloadable"
              size="sm"
              class="h-control-tight text-xs [&>svg]:size-3.5"
              :loading="props.downloading"
              @click="emit('download')"
            >
              {{ importing ? t('task.panel.errorFile') : t('file.download') }}
            </LoadingButton>
            <Button
              variant="outline"
              size="sm"
              class="h-control-tight text-xs"
              @click="emit('inspect')"
            >
              {{ t('task.detailAction') }}
            </Button>
            <Button
              v-if="props.retryable"
              variant="outline"
              size="sm"
              class="h-control-tight text-xs"
              @click="emit('retry')"
            >
              {{ t('common.retry') }}
            </Button>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>
