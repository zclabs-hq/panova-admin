<script setup lang="ts">
import type { SystemTaskResult } from '@panova/framework/service/api'
import { getFileExtensionIcon } from '@panova/framework/components/business-file'
import { EmptyState, LoadFailure, LoadingState } from '@panova/framework/components/feedback'
import { TaskErrorList } from '@panova/framework/components/file-template'
import { FormSection, FormSheet } from '@panova/framework/components/form'
import { LogDetailField, LogFieldGrid } from '@panova/framework/components/log'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, isTaskActive, TASK_STATUS, TASK_TYPE_SOURCE } from '@panova/framework/enums'
import { formatMinuteDateTime } from '@panova/framework/lib/dayjs'
import {
  fetchOperationTaskResult,
  fetchOperationTaskResultFile,
  fetchOperationTaskSource,
  fetchTaskById,
  fetchTaskByOperationLog,
  fetchTaskResult,
  fetchTaskResultFile,
  fetchTaskSource,
} from '@panova/framework/service/api'
import { isForbiddenError } from '@panova/framework/service/request-error'
import { toastRequestError } from '@panova/framework/service/request-toast'
import {
  canDownloadTaskResult,
  canDownloadTaskSource,
  formatTaskDuration,
  formatTaskFormats,
  formatTaskLocale,
  isExportTask,
  isImportTask,
  resultFileName,
  taskErrorsOf,
  taskResultFilesOf,
  taskSourceFilesOf,
  taskSubtitleOf,
  taskTitleOf,
  useBackgroundTaskStore,
} from '@panova/framework/stores/background-task'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@panova/ui/components/ui/tabs'
import { cn } from '@panova/ui/lib/cn'
import { BADGE_BASE_CLASS } from '@panova/ui/lib/tone'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useRaceGuard } from '@panova/utils/composables/useRaceGuard'
import { EMPTY_VALUE_PLACEHOLDER, joinDisplayParts } from '@panova/utils/display'
import { formatFileSize, saveFileBlob } from '@panova/utils/file'
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'

// 任务详情抽屉，切换页签时始终显示结果、数量和用时
defineOptions({ name: 'TaskDetailSheet' })

/** 后台任务详情抽屉入参 */
const props = withDefaults(defineProps<{
  /** 抽屉是否打开 */
  open: boolean
  /** 任务 ID，从任务浮层或我的任务页进入时传入 */
  taskId?: Nullable<string>
  /** 从操作日志进入时，用日志 ID 查询关联任务，抽屉只允许查看和下载 */
  operationId?: Nullable<string>
  /** 只读模式：隐藏取消与重试等写操作 */
  readonly?: boolean
}>(), {
  taskId: null,
  operationId: null,
  readonly: false,
})

const emit = defineEmits<{
  /** 同步抽屉开关状态 */
  'update:open': [value: boolean]
  /** 取消、重试或刷新后通知调用方更新列表 */
  'updated': []
}>()

const { t } = useI18n()

/** 全局后台任务仓库 */
const taskStore = useBackgroundTaskStore()

/** 任务状态字典 */
const statusDict = useDict(DICT_TYPE.TASK_STATUS)

/** 文件业务来源字典 */
const businessDict = useDict(DICT_TYPE.FILE_BUSINESS_SOURCE)

/** 当前页签：概览、文件或异常明细 */
const activeTab = ref('overview')

/** 重新提交导出任务后，抽屉改为显示新任务 */
const retriedTaskId = shallowRef<Nullable<string>>(null)

/** 服务端读取的完整任务记录 */
const fetchedTask = shallowRef<Nullable<SystemTaskResult>>(null)

/** 读取任务失败时的错误对象 */
const loadError = shallowRef<unknown>(null)

/** 切换任务或关闭抽屉后，忽略旧请求返回的详情 */
const loadGuard = useRaceGuard()

/** 当前详情请求的取消控制器 */
let loadController: Nullable<AbortController> = null

/** 正在下载的文件标识 */
const downloadingKey = ref<Nullable<string>>(null)

/** 是否正在取消任务 */
const { state: cancelling, setTrue: startCancel, setFalse: endCancel } = useBoolean()

/** 是否正在重试任务 */
const { state: retrying, setTrue: startRetry, setFalse: endRetry } = useBoolean()

/** 从操作日志进入或指定 readonly 时，禁用取消和重试 */
const isReadonly = computed(() => props.readonly || Boolean(props.operationId))

/** 当前用于查询的任务 ID（重试成功后会切到新任务） */
const effectiveTaskId = computed(() => retriedTaskId.value ?? props.taskId)

/** 个人任务从全局列表同步进度，操作日志入口只使用按日志 ID 查询的详情 */
const liveTask = computed(() => (
  effectiveTaskId.value && !props.operationId
    ? taskStore.tasks.find(entry => entry.id === effectiveTaskId.value) ?? null
    : null
))

/** 进行中用推送更新状态和计数，结束后以详情接口返回的完整记录为准 */
const task = computed<Nullable<SystemTaskResult>>(() => {
  const fetched = fetchedTask.value

  const live = liveTask.value

  if (!fetched) {
    return live
  }
  if (!live) {
    return fetched
  }
  if (isTaskActive(live.status)) {
    return {
      ...fetched,
      status: live.status,
      total: live.total,
      succeeded: live.succeeded,
      failed: live.failed,
      startedAt: live.startedAt ?? fetched.startedAt,
    }
  }
  return fetched
})

/** 任务是否仍在执行 */
const active = computed(() => (task.value
  ? isTaskActive(task.value.status)
  : false))

/** 源文件清单 */
const sourceFiles = computed(() => (task.value
  ? taskSourceFilesOf(task.value)
  : []))

/** 成品或错误文件清单 */
const resultFiles = computed(() => (task.value
  ? taskResultFilesOf(task.value)
  : []))

/** 结构化异常明细 */
const errors = computed(() => (task.value
  ? taskErrorsOf(task.value)
  : []))

/** 是否有可显示的源文件或成品 */
const hasAnyFile = computed(() => sourceFiles.value.length > 0 || resultFiles.value.length > 0)

/** 当前用户是否有权下载成品或错误文件 */
const canDownloadResult = computed(() => (task.value
  ? canDownloadTaskResult(task.value)
  : false))

/** 当前用户是否有权下载源文件 */
const canDownloadSource = computed(() => (task.value
  ? canDownloadTaskSource(task.value)
  : false))

/** 是否显示结果文件已过期的提示 */
const resultExpired = computed(() => {
  if (!task.value) {
    return false
  }
  return task.value.status === TASK_STATUS.EXPIRED
    || (Boolean(task.value.expiresAt) && !canDownloadResult.value && resultFiles.value.length > 0)
})

/** 抽屉标题 */
const sheetTitle = computed(() => (task.value
  ? taskTitleOf(task.value)
  : t('task.detail.title')))

/** 抽屉副标题 */
const sheetDescription = computed(() => (
  task.value
    ? taskSubtitleOf(task.value, t, { includeTotal: true })
    : ''
))

/** 业务来源展示文本 */
const businessLabel = computed(() => {
  if (!task.value?.businessModule || !task.value.businessType) {
    return EMPTY_VALUE_PLACEHOLDER
  }

  const code = `${task.value.businessModule}:${task.value.businessType}`

  return businessDict.label(code, code)
})

/** 任务结果的文字和颜色 */
const summaryResult = computed(() => {
  const current = task.value

  if (!current) {
    return { text: EMPTY_VALUE_PLACEHOLDER, textClass: '' }
  }
  if (isTaskActive(current.status)) {
    const percent = current.total > 0
      ? Math.round((current.succeeded + current.failed) / current.total * 100)
      : 0

    return {
      text: current.total > 0
        ? `${statusDict.label(current.status)} · ${percent}%`
        : statusDict.label(current.status),
      textClass: statusDict.textClass(current.status),
    }
  }
  // 导出失败时，已处理的记录数不代表成功导出的数量
  if (current.status === TASK_STATUS.FAILED && (isExportTask(current) || current.succeeded === 0)) {
    return {
      text: statusDict.label(current.status),
      textClass: statusDict.textClass(current.status),
    }
  }
  if (current.failed > 0) {
    return {
      text: t('task.panel.resultWithFailed', { succeeded: current.succeeded, failed: current.failed }),
      textClass: statusDict.textClass(current.status),
    }
  }
  if (current.succeeded > 0) {
    return {
      text: t('task.panel.result', { succeeded: current.succeeded }),
      textClass: statusDict.textClass(current.status),
    }
  }
  return {
    text: statusDict.label(current.status),
    textClass: statusDict.textClass(current.status),
  }
})

/** 按任务类型显示记录数或文件数 */
const summaryVolume = computed(() => {
  const current = task.value

  if (!current) {
    return EMPTY_VALUE_PLACEHOLDER
  }

  const countsFiles = current.category === 'ATTACHMENT'
    || current.type === TASK_TYPE_SOURCE.SYSTEM_FILE_UPLOAD
    || current.type === TASK_TYPE_SOURCE.SYSTEM_FILE_ZIP

  if (countsFiles) {
    return t('file.fileCount', { count: current.total })
  }
  if (current.total > 0) {
    return t('common.total', { total: current.total })
  }
  if (resultFiles.value.length > 0) {
    return t('file.fileCount', { count: resultFiles.value.length })
  }
  return EMPTY_VALUE_PLACEHOLDER
})

/** 任务用时 */
const summaryDuration = computed(() => (
  task.value
    ? formatTaskDuration(task.value.startedAt, task.value.finishedAt, t)
    : EMPTY_VALUE_PLACEHOLDER
))

/** 当前任务是否允许取消 */
const canCancel = computed(() => !isReadonly.value && Boolean(task.value) && active.value)

/** 当前任务是否允许重试 */
const canRetry = computed(() => (
  !isReadonly.value && Boolean(task.value) && !active.value && taskStore.canRetryTask(task.value!)
))

/** 通过操作日志查看任务时，区分权限不足与其他读取错误 */
const permissionDenied = computed(() => isForbiddenError(loadError.value))

/**
 * 中止当前未完成的详情请求
 */
function abortLoad() {
  if (loadController) {
    loadController.abort()
    loadController = null
  }
}

/**
 * 从服务端加载完整任务详情（含结果文件清单与异常明细）
 */
async function loadTask() {
  if (!props.open) {
    return
  }

  const operationId = props.operationId

  const taskId = effectiveTaskId.value

  if (!operationId && !taskId) {
    fetchedTask.value = null
    loadError.value = null
    return
  }

  abortLoad()

  const controller = new AbortController()

  loadController = controller
  loadError.value = null

  await loadGuard.run(async (isStale) => {
    try {
      const result = operationId
        ? await fetchTaskByOperationLog(operationId, controller.signal)
        : await fetchTaskById(taskId!, controller.signal)

      if (!isStale()) {
        fetchedTask.value = result
      }
    }
    catch (error) {
      if (!isStale() && !controller.signal.aborted) {
        loadError.value = error
      }
    }
  })
}

/**
 * 构建成品列表的下载状态键
 *
 * @param index 成品列表索引
 * @returns 下载键
 */
function resultDownloadKey(index: number): string {
  return `result:${index}`
}

/**
 * 按索引下载单个成品或错误文件
 *
 * @param index 成品列表索引
 */
async function handleDownloadResultFile(index: number) {
  const current = task.value

  if (!current || downloadingKey.value) {
    return
  }

  const target = resultFiles.value[index]

  if (!target) {
    return
  }

  const hasResultArray = (current.resultFiles?.length ?? 0) > 0

  downloadingKey.value = resultDownloadKey(index)
  try {
    const filePayload = props.operationId
      ? (hasResultArray
          ? await fetchOperationTaskResultFile(props.operationId, index)
          : await fetchOperationTaskResult(props.operationId))
      : (hasResultArray
          ? await fetchTaskResultFile(current.id, index)
          : await fetchTaskResult(current.id))

    saveFileBlob(filePayload.blob, filePayload.fileName ?? target.name ?? resultFileName(current))
  }
  catch (error) {
    toastRequestError(error)
  }
  finally {
    downloadingKey.value = null
  }
}

/**
 * 按列表顺序逐个下载结果文件或 ZIP 分包
 */
async function handleDownloadAllResults() {
  const current = task.value

  if (!current || downloadingKey.value || resultFiles.value.length === 0) {
    return
  }

  downloadingKey.value = 'result:all'
  try {
    for (let index = 0; index < resultFiles.value.length; index++) {
      const target = resultFiles.value[index]!

      const downloadRequest = props.operationId
        ? fetchOperationTaskResultFile(props.operationId, index)
        : fetchTaskResultFile(current.id, index)

      // oxlint-disable-next-line no-await-in-loop -- 逐个保存文件，避免同时发起过多下载请求
      const filePayload = await downloadRequest

      saveFileBlob(filePayload.blob, filePayload.fileName ?? target.name)
    }
  }
  catch (error) {
    toastRequestError(error)
  }
  finally {
    downloadingKey.value = null
  }
}

/**
 * 下载导入任务的主源文件
 */
async function handleDownloadSource() {
  const current = task.value

  if (!current || downloadingKey.value) {
    return
  }

  downloadingKey.value = 'source'
  try {
    const filePayload = props.operationId
      ? await fetchOperationTaskSource(props.operationId)
      : await fetchTaskSource(current.id)

    saveFileBlob(filePayload.blob, filePayload.fileName ?? sourceFiles.value[0]?.name ?? `source-${current.id}`)
  }
  catch (error) {
    toastRequestError(error)
  }
  finally {
    downloadingKey.value = null
  }
}

/**
 * 取消进行中的任务并刷新详情
 */
async function handleCancel() {
  const current = task.value

  if (!current || isReadonly.value || cancelling.value) {
    return
  }

  startCancel()
  try {
    await taskStore.cancelTask(current)
    await loadTask()
    emit('updated')
  }
  finally {
    endCancel()
  }
}

/**
 * 导出重试后切换到新任务，上传重试后刷新当前任务
 */
async function handleRetry() {
  const current = task.value

  if (!current || isReadonly.value || retrying.value) {
    return
  }

  startRetry()
  try {
    const nextTaskId = await taskStore.retryTask(current)

    if (nextTaskId) {
      retriedTaskId.value = nextTaskId
    }
    else {
      await loadTask()
    }
    emit('updated')
  }
  finally {
    endRetry()
  }
}

/**
 * 处理抽屉开关变化
 *
 * @param value 目标开关状态
 */
function handleOpenChange(value: boolean) {
  emit('update:open', value)
}

watch(
  () => [
    props.open,
    props.taskId,
    props.operationId,
    retriedTaskId.value,
  ],
  ([open]) => {
    if (!open) {
      abortLoad()
      loadGuard.invalidate()
      fetchedTask.value = null
      loadError.value = null
      retriedTaskId.value = null
      activeTab.value = 'overview'
      return
    }
    void loadTask()
  },
  { immediate: true },
)

// 收到任务结束通知后再查一次详情，补齐错误明细和结果文件
watch(
  () => liveTask.value?.status,
  (nextStatus, prevStatus) => {
    if (
      props.open
      && nextStatus
      && prevStatus
      && isTaskActive(prevStatus)
      && !isTaskActive(nextStatus)
    ) {
      void loadTask()
    }
  },
)

// 异常明细为空时自动切回概览页签
watch(
  () => errors.value.length,
  (count) => {
    if (count === 0 && activeTab.value === 'errors') {
      activeTab.value = 'overview'
    }
  },
)

onBeforeUnmount(abortLoad)
</script>

<template>
  <FormSheet
    :open="props.open"
    :title="sheetTitle"
    :description="sheetDescription"
    width="sm"
    hide-footer
    @update:open="handleOpenChange"
  >
    <template v-if="task" #after-title>
      <span :class="cn(BADGE_BASE_CLASS, statusDict.colorClass(task.status))">
        {{ statusDict.label(task.status) }}
      </span>
    </template>

    <template #header-actions>
      <LoadingButton
        v-if="canCancel"
        variant="outline"
        size="sm"
        class="h-control-tight text-xs"
        :loading="cancelling"
        @click="handleCancel"
      >
        {{ t('common.cancel') }}
      </LoadingButton>
      <LoadingButton
        v-else-if="canRetry"
        variant="outline"
        size="sm"
        class="h-control-tight text-xs"
        :loading="retrying"
        @click="handleRetry"
      >
        {{ t('common.retry') }}
      </LoadingButton>
    </template>

    <LoadingState v-if="loadGuard.loading.value && !task" kind="form" :rows="6" />
    <LoadFailure v-else-if="loadError && !task" :permission-denied="permissionDenied" @retry="loadTask" />
    <EmptyState v-else-if="!task" :text="t('task.detail.empty')" class="h-48" />

    <div v-else class="col gap-base">
      <dl class="grid grid-cols-3 divide-x divide-border/60 rounded-md border divider-soft bg-muted/30">
        <div class="col min-w-0 gap-0.5 px-base py-tight">
          <dt class="text-caption-muted">
            {{ t('task.detail.summary.result') }}
          </dt>
          <dd :class="cn('truncate text-sm font-medium', summaryResult.textClass)" :title="summaryResult.text">
            {{ summaryResult.text }}
          </dd>
        </div>
        <div class="col min-w-0 gap-0.5 px-base py-tight">
          <dt class="text-caption-muted">
            {{ t('task.detail.summary.volume') }}
          </dt>
          <dd class="truncate text-sm font-medium">
            {{ summaryVolume }}
          </dd>
        </div>
        <div class="col min-w-0 gap-0.5 px-base py-tight">
          <dt class="text-caption-muted">
            {{ t('task.detail.summary.duration') }}
          </dt>
          <dd class="truncate text-sm font-medium">
            {{ summaryDuration }}
          </dd>
        </div>
      </dl>

      <!-- 概览 / 文件 / 异常明细 -->
      <Tabs v-model="activeTab" class="col gap-base">
        <TabsList class="tabs-list-compact self-start">
          <TabsTrigger value="overview" class="tabs-trigger-compact">
            {{ t('task.detail.tabs.overview') }}
          </TabsTrigger>
          <TabsTrigger value="files" class="tabs-trigger-compact">
            {{ t('task.detail.tabs.files') }}
          </TabsTrigger>
          <TabsTrigger v-if="errors.length > 0" value="errors" class="tabs-trigger-compact">
            {{ t('task.detail.tabs.errors', { count: errors.length }) }}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" class="mt-0 col gap-base">
          <FormSection :title="t('task.detail.sections.basic')">
            <LogFieldGrid>
              <LogDetailField :label="t('task.detail.fields.business')">
                {{ businessLabel }}
              </LogDetailField>
              <LogDetailField v-if="task.businessNo" :label="t('task.detail.fields.businessNo')">
                {{ task.businessNo }}
              </LogDetailField>
              <LogDetailField v-if="task.templateName" :label="t('task.detail.fields.template')">
                {{ task.templateName }}
              </LogDetailField>
              <LogDetailField v-if="task.purposeName" :label="t('task.detail.fields.purpose')">
                {{ task.purposeName }}
              </LogDetailField>
              <LogDetailField v-if="task.locale" :label="t('task.detail.fields.locale')">
                {{ formatTaskLocale(task.locale, t) }}
              </LogDetailField>
              <LogDetailField v-if="task.formats?.length" :label="t('task.detail.fields.formats')">
                {{ formatTaskFormats(task.formats, t) }}
              </LogDetailField>
              <LogDetailField v-if="task.createdByName" :label="t('task.detail.fields.creator')">
                {{ task.createdByName }}
              </LogDetailField>
              <LogDetailField :label="t('task.detail.fields.createdAt')">
                {{ task.createdAt ? formatMinuteDateTime(task.createdAt) : EMPTY_VALUE_PLACEHOLDER }}
              </LogDetailField>
              <LogDetailField v-if="task.startedAt" :label="t('task.detail.fields.startedAt')">
                {{ formatMinuteDateTime(task.startedAt) }}
              </LogDetailField>
              <LogDetailField v-if="task.finishedAt" :label="t('task.detail.fields.finishedAt')">
                {{ formatMinuteDateTime(task.finishedAt) }}
              </LogDetailField>
              <LogDetailField v-if="task.expiresAt" :label="t('task.detail.fields.expiresAt')">
                {{ formatMinuteDateTime(task.expiresAt) }}
              </LogDetailField>
              <LogDetailField v-if="task.remark" :label="t('task.detail.fields.remark')" class="col-span-full">
                <span class="break-words whitespace-pre-wrap">{{ task.remark }}</span>
              </LogDetailField>
              <LogDetailField v-if="task.errorMessage" :label="t('task.detail.fields.errorMessage')" class="col-span-full">
                <span class="break-words whitespace-pre-wrap text-destructive">{{ task.errorMessage }}</span>
              </LogDetailField>
            </LogFieldGrid>
          </FormSection>
        </TabsContent>

        <TabsContent value="files" class="mt-0 col gap-loose">
          <EmptyState v-if="!hasAnyFile" :text="t('task.detail.noFiles')" class="h-40" />

          <template v-else>
            <FormSection v-if="resultFiles.length > 0" :title="isImportTask(task) ? t('task.detail.sections.errorFile') : t('task.detail.sections.resultFiles')">
              <template v-if="resultFiles.length > 1 && canDownloadResult" #actions>
                <LoadingButton
                  variant="outline"
                  size="sm"
                  class="h-control-tight text-xs"
                  :loading="downloadingKey === 'result:all'"
                  @click="handleDownloadAllResults"
                >
                  {{ t('task.detail.downloadAll') }}
                </LoadingButton>
              </template>

              <p v-if="resultExpired" class="text-caption-muted">
                {{ t('task.detail.resultExpired') }}
              </p>
              <p v-else-if="task.canDownloadResult === false" class="text-caption-muted">
                {{ t('task.detail.noDownloadPermission') }}
              </p>

              <ul class="col gap-tight">
                <li
                  v-for="(file, index) in resultFiles"
                  :key="`${file.fileId}-${index}`"
                  class="row-between gap-tight rounded-md surface-raised px-base py-tight"
                >
                  <div class="row min-w-0 flex-1 gap-tight">
                    <component :is="getFileExtensionIcon(file.name)" class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <div class="col min-w-0 flex-1">
                      <span class="truncate text-sm font-medium" :title="file.name">{{ file.name }}</span>
                      <span v-if="file.range || file.size > 0" class="truncate text-caption-muted">
                        {{ joinDisplayParts([file.range, file.size > 0 ? formatFileSize(file.size) : null]) }}
                      </span>
                    </div>
                  </div>
                  <LoadingButton
                    v-if="canDownloadResult"
                    variant="outline"
                    size="sm"
                    class="h-control-tight shrink-0 text-xs"
                    :loading="downloadingKey === resultDownloadKey(index)"
                    @click="handleDownloadResultFile(index)"
                  >
                    {{ t('file.download') }}
                  </LoadingButton>
                </li>
              </ul>
            </FormSection>

            <FormSection v-if="sourceFiles.length > 0" :title="t('task.detail.sections.sourceFiles')">
              <p v-if="task.canDownloadSource === false" class="text-caption-muted">
                {{ t('task.detail.noDownloadPermission') }}
              </p>

              <ul class="col gap-tight">
                <li
                  v-for="(file, index) in sourceFiles"
                  :key="`${file.fileId}-${index}`"
                  class="row-between gap-tight rounded-md surface-raised px-base py-tight"
                >
                  <div class="row min-w-0 flex-1 gap-tight">
                    <component :is="getFileExtensionIcon(file.name)" class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <div class="col min-w-0 flex-1">
                      <span class="truncate text-sm font-medium" :title="file.name">{{ file.name }}</span>
                      <span v-if="file.size > 0" class="truncate text-caption-muted">
                        {{ formatFileSize(file.size) }}
                      </span>
                    </div>
                  </div>
                  <LoadingButton
                    v-if="canDownloadSource"
                    variant="outline"
                    size="sm"
                    class="h-control-tight shrink-0 text-xs"
                    :loading="downloadingKey === 'source'"
                    @click="handleDownloadSource"
                  >
                    {{ t('file.download') }}
                  </LoadingButton>
                </li>
              </ul>
            </FormSection>
          </template>
        </TabsContent>

        <TabsContent v-if="errors.length > 0" value="errors" class="mt-0">
          <TaskErrorList :errors="errors" max-height="22rem" />
        </TabsContent>
      </Tabs>
    </div>
  </FormSheet>
</template>
