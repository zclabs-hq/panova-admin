<script setup lang="ts">
import type { FileFormat, ImportScope } from '@panova/framework/enums'
import type { FileTemplateAvailableResult } from '@panova/framework/service/api'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import {
  Ban,
  ChevronDown,
  CircleQuestionMark,
  Clock,
  Download,
  File as FileIcon,
  LoaderCircle,
  Upload,
  X,
} from '@lucide/vue'
import { getFileExtensionIcon } from '@panova/framework/components/business-file'
import { FormDialog, FormField } from '@panova/framework/components/form'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, FILE_FORMAT, FILE_TEMPLATE_TYPE, IMPORT_SCOPE, isTaskActive, TASK_STATUS } from '@panova/framework/enums'
import { fetchFileTemplateAvailable, fetchFileTemplateAvailableContent, fetchSystemImportSubmit, fetchTaskResult } from '@panova/framework/service/api'
import { toastRequestError } from '@panova/framework/service/request-toast'
import {
  canDownloadTaskResult,
  formatTaskDuration,
  taskErrorsOf,
  useBackgroundTaskStore,
} from '@panova/framework/stores/background-task'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { NoticeBar } from '@panova/ui/components/ui-ext/notice-bar'
import { PopoverCommand } from '@panova/ui/components/ui-ext/popover-command'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { Button } from '@panova/ui/components/ui/button'
import { CommandEmpty, CommandGroup, CommandItem } from '@panova/ui/components/ui/command'
import { InputGroup, InputGroupAddon, InputGroupTextarea } from '@panova/ui/components/ui/input-group'
import { Popover, PopoverContent, PopoverTrigger } from '@panova/ui/components/ui/popover'
import { Progress } from '@panova/ui/components/ui/progress'
import { cn } from '@panova/ui/lib/cn'
import { toast } from '@panova/ui/lib/toast'
import { TONE_CLASS } from '@panova/ui/lib/tone'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { joinDisplayParts } from '@panova/utils/display'
import { formatFileSize, saveFileBlob } from '@panova/utils/file'
import { isEnumValue, toNullableText } from '@panova/utils/value'
import { unrefElement, useDropZone, useFileDialog } from '@vueuse/core'
import { computed, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFileTemplateOptions } from '../composables/useFileTemplateOptions'
import { useFileTemplateTask, useTrackedBackgroundTask } from '../composables/useFileTemplateTask'
import { exportFileName, formatAccept, hasAllowedExtension } from '../utils/file-format'
import TaskErrorList from './TaskErrorList.vue'

// 选择模板并上传文件，提交后在弹框内查看导入进度和错误明细
defineOptions({ name: 'FileTemplateImportDialog' })

const props = defineProps<{
  /** 业务模块，例如 sales */
  businessModule: string
  /** 模块内的业务类型，例如 order */
  businessType: string
  /** 按单据导入时传入的单据 ID */
  businessId?: Nullable<string>
  /** 按单据导入时显示在标题中的单号，不提交给后端 */
  businessNo?: Nullable<string>
  /** 未指定导入范围时，根据是否传入单据 ID 判断 */
  purpose?: ImportScope
  /** 因权限或业务状态无法导入时显示的原因 */
  disabledReason?: Nullable<string>
}>()

const emit = defineEmits<{
  /** 导入任务提交成功后通知调用方 */
  submitted: [taskId: string]
}>()

/** 弹框的打开状态 */
const open = defineModel<boolean>('open', { required: true })

/** 备注最大字数 */
const REMARK_MAX_LENGTH = 500

/** 默认单文件大小上限（MiB） */
const DEFAULT_MAX_FILE_MB = 10

/** 1 MiB 对应的字节数 */
const BYTES_PER_MIB = 1024 * 1024

/** 弹框所处阶段 */
type ImportDialogPhase = 'form' | 'processing' | 'failed' | 'succeeded'

/** 可用于导入的模板 */
interface ImportTemplateOption extends FileTemplateAvailableResult {
  id: string
  purposeCode: string
  purposeLabel: string
  scope?: ImportScope
  allowedFormats: FileFormat[]
  maxFiles: Nullable<number>
  maxFileMb: number
  maxRows: Nullable<number>
  headerRow: Nullable<number>
  hasSampleFile: boolean
}

/** 任务详情返回前，用本地记录的模板名和文件信息展示本次提交 */
interface SubmittedImportSummary {
  templateName: string
  files: { name: string, size: number }[]
}

const { t } = useI18n()

/** 任务状态字典 */
const statusDict = useDict(DICT_TYPE.TASK_STATUS)

/** 业务来源字典，用于在标题中显示业务名称 */
const businessDict = useDict(DICT_TYPE.FILE_BUSINESS_SOURCE)

/** 后台任务仓库，用于下载文件和打开任务详情 */
const taskStore = useBackgroundTaskStore()

/** 当前入口对应的导入用途范围 */
const effectiveScope = computed<ImportScope>(() => props.purpose ?? (props.businessId
  ? IMPORT_SCOPE.RECORD
  : IMPORT_SCOPE.LIST))

/**
 * 解析导入模板允许的文件格式列表
 *
 * @param raw 接口返回的格式列表
 * @returns 非空文件格式列表
 */
function parseAllowedFormats(raw?: Nullable<FileFormat[]>): FileFormat[] {
  if (Array.isArray(raw)) {
    const parsed = raw.filter((item): item is FileFormat => isEnumValue(FILE_FORMAT, item))

    if (parsed.length > 0)
      return parsed
  }
  return [FILE_FORMAT.XLSX]
}

/**
 * 将可用模板转换为导入弹框中的选项
 *
 * @param template 可用模板接口返回项
 * @returns 带完整规则字段的模板选项，缺少 ID 时返回 null
 */
function normalizeTemplateOption(template: FileTemplateAvailableResult): Nullable<ImportTemplateOption> {
  if (typeof template.id !== 'string' || template.id === '')
    return null

  return {
    ...template,
    id: template.id,
    purposeCode: template.purpose ?? '',
    purposeLabel: template.purposeName ?? template.name,
    scope: template.scope ?? undefined,
    allowedFormats: parseAllowedFormats(template.allowedFormats),
    maxFiles: template.maxFiles ?? null,
    maxFileMb: template.maxFileMb ?? DEFAULT_MAX_FILE_MB,
    maxRows: template.maxRows ?? null,
    headerRow: template.headerRow ?? null,
    hasSampleFile: Boolean(template.hasSampleFile),
  }
}

/** 当前业务可用导入模板 */
const templates = useFileTemplateOptions(async (signal) => {
  const rows = await fetchFileTemplateAvailable({
    businessModule: props.businessModule,
    businessType: props.businessType,
    templateType: FILE_TEMPLATE_TYPE.IMPORT,
    purpose: effectiveScope.value,
  }, signal)

  return rows.map(normalizeTemplateOption).filter((item): item is ImportTemplateOption => item !== null)
})

/** 按用途范围过滤后的模板清单 */
const scopedTemplates = computed(() => templates.options.value.filter(item => !item.scope || item.scope === effectiveScope.value))

/** 带样例文件、可供下载的导入模板清单 */
const downloadableTemplates = computed(() => scopedTemplates.value.filter(item => item.hasSampleFile))

/** 提交后保留弹框，继续显示导入进度 */
const taskSubmit = useFileTemplateTask(() => {
  open.value = false
})

/** 跟踪当前任务的进度和最终结果 */
const trackedTask = useTrackedBackgroundTask()

/** 所选模板 ID */
const templateId = shallowRef('')

/** 已选择的文件列表 */
const files = shallowRef<File[]>([])

/** 导入备注 */
const remark = ref('')

/** 正在下载样例文件的模板 ID */
const downloadingTemplateId = shallowRef('')

/** 正在下载错误文件 */
const { state: downloadingError } = useBoolean()

/** 提交时的模板名和文件清单 */
const submittedSummary = shallowRef<Nullable<SubmittedImportSummary>>(null)

/** 当前弹框所处阶段 */
const phase = computed<ImportDialogPhase>(() => {
  if (!trackedTask.taskId.value)
    return 'form'

  const task = trackedTask.task.value

  if (!task || isTaskActive(task.status))
    return 'processing'

  if (task.status === TASK_STATUS.SUCCEEDED && task.failed === 0)
    return 'succeeded'

  return 'failed'
})

/** 当前所选模板 */
const selected = computed(() => scopedTemplates.value.find(item => item.id === templateId.value))

/** 优先显示任务返回的源文件，尚未返回时使用提交时的文件清单 */
const displayFiles = computed<{ name: string, size: number }[]>(() => {
  const task = trackedTask.task.value

  if (task?.sourceFiles?.length)
    return task.sourceFiles
  return submittedSummary.value?.files ?? []
})

/** 业务名称，字典中没有对应项时返回空字符串 */
const businessLabel = computed(() => {
  const code = `${props.businessModule}:${props.businessType}`

  const label = businessDict.label(code)

  return label === code
    ? ''
    : label
})

/** 弹框标题 */
const title = computed(() => {
  if (props.businessId && props.businessNo)
    return t('import.recordTitle', { no: props.businessNo })
  return businessLabel.value
    ? t('import.title', { name: businessLabel.value })
    : t('import.action')
})

/** 弹框副标题 */
const description = computed(() => {
  if (phase.value === 'form')
    return t('import.formDescription')
  return joinDisplayParts([
    submittedSummary.value?.templateName ?? selected.value?.name,
    t('file.fileCount', { count: displayFiles.value.length }),
  ])
})

/** 模板下拉选项 */
const templateOptions = computed<SelectOption<string>[]>(() => scopedTemplates.value.map(template => ({
  value: template.id,
  label: template.name,
  hint: template.allowedFormats.join(' / '),
  searchText: [template.name, template.code, template.purposeLabel].join(' '),
})))

/** 所选模板允许的格式列表 */
const allowedFormats = computed<FileFormat[]>(() => selected.value?.allowedFormats ?? [FILE_FORMAT.XLSX])

/** 允许的格式，如 `XLSX` 或 `XLSX / CSV` */
const allowedFormatsLabel = computed(() => allowedFormats.value.join(' / '))

/** 传给原生文件选择器的 accept 属性 */
const fileAccept = computed(() => formatAccept(allowedFormats.value))

/** 单次最多上传的文件数，null 表示不限 */
const maxFilesLimit = computed(() => selected.value?.maxFiles ?? null)

/** 是否允许同时选择多个文件 */
const allowMultiple = computed(() => maxFilesLimit.value === null || maxFilesLimit.value > 1)

/** 单文件大小上限（MiB） */
const maxFileMb = computed(() => selected.value?.maxFileMb ?? DEFAULT_MAX_FILE_MB)

/** 是否已达到模板文件数上限 */
const maxFilesReached = computed(() => maxFilesLimit.value !== null && files.value.length >= maxFilesLimit.value)

/** 业务不允许导入时锁定表单 */
const formLocked = computed(() => Boolean(props.disabledReason))

/** 拖拽区是否禁用 */
const isDropDisabled = computed(() => formLocked.value || !selected.value || maxFilesReached.value)

/** 模板选择框下方的文件限制说明 */
const templateSummary = computed(() => {
  if (!selected.value)
    return undefined
  return joinDisplayParts([
    allowedFormatsLabel.value,
    maxFilesLimit.value === null
      ? t('import.summaryFilesUnlimited')
      : t('import.summaryFilesLimited', { count: maxFilesLimit.value }),
    t('import.summaryFileSize', { size: maxFileMb.value }),
  ])
})

/** 填写说明气泡标题 */
const guideTitle = computed(() => {
  if (!selected.value)
    return t('import.guideTitle')
  return joinDisplayParts([
    selected.value.purposeLabel || selected.value.name,
    t('import.guideTitle'),
  ])
})

/** 填写说明中的文件数量和大小限制 */
const guideFilesText = computed(() => maxFilesLimit.value === null
  ? t('import.guideFilesUnlimited', { size: maxFileMb.value })
  : t('import.guideFilesLimited', { count: maxFilesLimit.value, size: maxFileMb.value }))

/** 拖放区显示的文件格式和数量限制 */
const dropRuleText = computed(() => allowMultiple.value
  ? t('import.dropRuleMultiple', { formats: allowedFormatsLabel.value })
  : t('import.dropRuleSingle', { formats: allowedFormatsLabel.value }))

/** 已选文件总字节数 */
const totalBytes = computed(() => files.value.reduce((sum, item) => sum + item.size, 0))

/** 是否可以开始导入 */
const canSubmit = computed(() => {
  if (formLocked.value || !selected.value || files.value.length === 0)
    return false
  return maxFilesLimit.value === null || files.value.length <= maxFilesLimit.value
})

/**
 * 校验并追加用户选择或拖入的文件
 *
 * @param incoming 新增文件数组
 */
function addFiles(incoming: readonly File[]) {
  // 1. 表单已锁定、未选模板或文件数已达上限时停止添加
  if (formLocked.value || !selected.value || incoming.length === 0)
    return
  if (maxFilesReached.value && maxFilesLimit.value !== null) {
    toast.error(t('import.maxFilesTitle', { count: maxFilesLimit.value }))
    return
  }

  // 2. 检查扩展名和文件大小，按文件名、大小和最后修改时间去重
  const maxBytes = maxFileMb.value * BYTES_PER_MIB

  const existingKeys = new Set(files.value.map(item => `${item.name}:${item.size}:${item.lastModified}`))

  const accepted: File[] = []

  let hasInvalidFormat = false
  let oversizedName = ''

  for (const item of incoming) {
    if (!hasAllowedExtension(item, allowedFormats.value)) {
      hasInvalidFormat = true
      continue
    }
    if (item.size > maxBytes) {
      if (!oversizedName)
        oversizedName = item.name
      continue
    }

    const key = `${item.name}:${item.size}:${item.lastModified}`

    if (existingKeys.has(key))
      continue
    existingKeys.add(key)
    accepted.push(item)
  }

  if (hasInvalidFormat)
    toast.error(t('import.fileFormatInvalid', { formats: allowedFormatsLabel.value }))
  if (oversizedName)
    toast.error(t('import.fileSizeInvalid', { name: oversizedName, size: maxFileMb.value }))
  if (accepted.length === 0)
    return

  // 3. 只添加上限以内的文件，超出时提示用户
  if (maxFilesLimit.value !== null) {
    const remaining = maxFilesLimit.value - files.value.length

    if (remaining <= 0) {
      toast.error(t('import.maxFilesTitle', { count: maxFilesLimit.value }))
      return
    }
    if (accepted.length > remaining) {
      files.value = [
        ...files.value,
        ...accepted.slice(0, remaining),
      ]
      toast.warning(t('import.maxFilesExceeded', { count: maxFilesLimit.value }))
      return
    }
  }

  files.value = [
    ...files.value,
    ...accepted,
  ]
}

/**
 * 从已选列表中移除指定下标的文件
 *
 * @param index 文件下标
 */
function removeFile(index: number) {
  files.value = files.value.filter((_, currentIndex) => currentIndex !== index)
}

/** 清空已选文件 */
function clearFiles() {
  files.value = []
}

const dropZone = useTemplateRef('dropZone')

/** 处理拖入的文件 */
const { isOverDropZone } = useDropZone(() => {
  const element = unrefElement(dropZone)

  return element instanceof HTMLElement
    ? element
    : null
}, {
  onDrop: (dropped) => {
    if (dropped?.length)
      addFiles(dropped)
  },
})

/** 点击拖拽区时打开系统文件选择框 */
const { open: openFileDialog, onChange: onFilesSelected } = useFileDialog({
  accept: fileAccept,
  multiple: allowMultiple,
  reset: true,
})

onFilesSelected((selectedList) => {
  if (selectedList?.length)
    addFiles(Array.from(selectedList))
})

/** 按当前模板的格式和多选设置打开文件选择框 */
function triggerFileDialog() {
  if (isDropDisabled.value)
    return
  openFileDialog({
    accept: fileAccept.value,
    multiple: allowMultiple.value,
  })
}

/** 加载可用的导入模板 */
async function loadTemplates() {
  const rows = await templates.load()

  if (!rows)
    return
  templateId.value = scopedTemplates.value[0]?.id ?? ''
}

// 切换模板时清理已选文件，避免旧格式文件误提交
watch(templateId, (next, prev) => {
  if (prev && next && prev !== next)
    files.value = []
})

// 打开弹框或导入范围变化时重新加载模板，关闭时重置表单和任务状态
watch([
  open,
  () => props.businessModule,
  () => props.businessType,
  effectiveScope,
], async ([value]) => {
  files.value = []
  remark.value = ''
  templateId.value = ''
  submittedSummary.value = null
  trackedTask.reset()
  if (!value) {
    templates.reset()
    return
  }
  await loadTemplates()
}, { immediate: true })

/**
 * 从标题栏菜单下载导入模板样例文件
 *
 * @param template 要下载的模板
 * @param close 关闭菜单回调
 */
async function downloadTemplate(template: ImportTemplateOption, close: () => void) {
  close()
  if (downloadingTemplateId.value)
    return
  downloadingTemplateId.value = template.id
  try {
    const { blob, fileName } = await fetchFileTemplateAvailableContent(template.id, {
      businessModule: props.businessModule,
      businessType: props.businessType,
    })

    saveFileBlob(blob, fileName ?? template.fileName ?? exportFileName([template.name], template.allowedFormats[0] ?? FILE_FORMAT.XLSX))
  }
  catch (error) {
    toastRequestError(error)
  }
  finally {
    downloadingTemplateId.value = ''
  }
}

/** 提交导入任务，成功后在当前弹框中跟踪进度 */
async function submitImport() {
  const template = selected.value

  if (!template || !canSubmit.value)
    return

  const uploaded = [...files.value]

  const templateName = template.name

  const taskId = await taskSubmit.submitTask(() => fetchSystemImportSubmit({
    command: {
      templateId: template.id,
      businessId: props.businessId ?? null,
      remark: toNullableText(remark.value.slice(0, REMARK_MAX_LENGTH)),
    },
    files: uploaded,
  }), {
    closeOnSubmit: false,
  })

  if (!taskId)
    return

  submittedSummary.value = {
    templateName,
    files: uploaded.map(item => ({ name: item.name, size: item.size })),
  }
  trackedTask.track(taskId)
  emit('submitted', taskId)
}

/** 总行数未知时，排队显示 0%，执行中暂时显示 15% */
const progressPercent = computed(() => {
  const task = trackedTask.task.value

  if (!task || task.total <= 0) {
    return task?.status === TASK_STATUS.RUNNING
      ? 15
      : 0
  }
  return Math.min(100, Math.round((task.succeeded + task.failed) / task.total * 100))
})

/** 处理中状态标签 */
const processingStatusText = computed(() => {
  const task = trackedTask.task.value

  if (!task || task.status === TASK_STATUS.PENDING)
    return statusDict.label(TASK_STATUS.PENDING)
  return t('import.validatingStatus')
})

/** 任务异常明细列表 */
const taskErrors = computed(() => {
  const task = trackedTask.task.value

  return task
    ? taskErrorsOf(task)
    : []
})

/** 任务可能只返回部分错误明细，汇总时取失败数和明细条数中的较大值 */
const failedErrorCount = computed(() => {
  const task = trackedTask.task.value

  return Math.max(task?.failed ?? 0, taskErrors.value.length)
})

/** 失败阶段左侧结果文案 */
const failedResultText = computed(() => {
  if (failedErrorCount.value > 0)
    return t('import.resultFailedErrors', { count: failedErrorCount.value })

  const task = trackedTask.task.value

  return task?.errorMessage || statusDict.label(task?.status ?? TASK_STATUS.FAILED)
})

/** 导入失败时显示的数据量 */
const failedSummaryText = computed(() => {
  const task = trackedTask.task.value

  const totalLabel = task && task.total > 0
    ? t('import.rowTotal', {
        count: task.total.toLocaleString(),
      })
    : undefined

  return joinDisplayParts([
    t('file.fileCount', { count: displayFiles.value.length }),
    totalLabel,
  ])
})

/** 是否允许下载错误文件 */
const canDownloadError = computed(() => {
  const task = trackedTask.task.value

  return task
    ? canDownloadTaskResult(task)
    : false
})

/** 导入成功后写入的行数 */
const writtenCount = computed(() => {
  const task = trackedTask.task.value

  if (!task)
    return 0
  if (task.succeeded > 0)
    return task.succeeded
  if (typeof task.result?.written === 'number')
    return task.result.written
  return task.total
})

/** 导入成功后显示的用时 */
const durationText = computed(() => {
  const task = trackedTask.task.value

  return formatTaskDuration(task?.startedAt ?? task?.createdAt, task?.finishedAt, t)
})

/** 关闭弹框，已提交的任务继续在后台执行 */
function runInBackground() {
  open.value = false
}

/** 下载本次导入的错误文件 */
async function downloadErrorFile() {
  const task = trackedTask.task.value

  if (!task || downloadingError.value)
    return

  downloadingError.value = true
  try {
    const { blob, fileName } = await fetchTaskResult(task.id)

    const titleLabel = submittedSummary.value?.templateName ?? t('import.action')

    const defaultErrorName = exportFileName([
      titleLabel,
      t('task.panel.errorFile'),
    ], FILE_FORMAT.XLSX)

    const fallbackName = task.resultFiles?.[0]?.name
      ?? task.result?.fileName
      ?? defaultErrorName

    saveFileBlob(blob, fileName ?? fallbackName)
  }
  catch (error) {
    toastRequestError(error)
  }
  finally {
    downloadingError.value = false
  }
}

/** 返回表单阶段重新选择文件，保留当前模板与备注 */
function reselectFiles() {
  files.value = []
  submittedSummary.value = null
  trackedTask.reset()
}

/** 关闭导入弹框并打开任务详情 */
function viewTask() {
  const taskId = trackedTask.taskId.value

  open.value = false
  if (taskId)
    void taskStore.openTask(taskId)
}
</script>

<template>
  <FormDialog
    v-model:open="open"
    :title="title"
    :description="description"
    :width="phase === 'form' ? 'xl' : 'md'"
    :auto-focus="false"
  >
    <template v-if="phase === 'form'" #header-actions>
      <PopoverCommand :search-placeholder="t('import.searchTemplate')" content-class="w-72" align="end">
        <template #trigger="{ open: menuOpen }">
          <LoadingButton
            variant="ghost"
            size="sm"
            :loading="downloadingTemplateId !== ''"
            :aria-expanded="menuOpen"
            :disabled="!downloadableTemplates.length"
          >
            {{ t('import.downloadTemplate') }}
            <ChevronDown v-if="!downloadingTemplateId" class="size-3.5 shrink-0" aria-hidden="true" />
          </LoadingButton>
        </template>
        <template #default="{ close }">
          <CommandEmpty>{{ t('import.noMatch') }}</CommandEmpty>
          <CommandGroup class="option-list p-0">
            <CommandItem
              v-for="template in downloadableTemplates"
              :key="template.id"
              :value="[template.name, template.code, template.purposeLabel, template.fileName ?? ''].join(' ')"
              class="select-option-row"
              @select="downloadTemplate(template, close)"
            >
              <span class="min-w-0 flex-auto truncate">{{ template.name }}</span>
              <span class="min-w-0 shrink-[3] truncate text-caption-muted">
                {{ template.allowedFormats.join(' / ') }}
              </span>
            </CommandItem>
          </CommandGroup>
        </template>
      </PopoverCommand>
    </template>

    <!-- 选择模板、填写备注并添加文件 -->
    <div v-if="phase === 'form'" class="col gap-base">
      <NoticeBar v-if="props.disabledReason" as="p" role="alert" tone="warning" variant="bordered" size="sm">
        {{ props.disabledReason }}
      </NoticeBar>

      <div class="grid gap-loose md:grid-cols-[minmax(0,1fr)_19rem]">
        <div class="col gap-base">
          <FormField :label="t('import.templateField')" :hint="templateSummary" :inline-hint="false">
            <template v-if="selected" #after-label>
              <Popover>
                <PopoverTrigger as-child>
                  <ActionIconButton :label="t('import.guideAction')" :tooltip="false" class="text-muted-foreground">
                    <CircleQuestionMark aria-hidden="true" />
                  </ActionIconButton>
                </PopoverTrigger>
                <PopoverContent align="start" class="w-80 max-w-viewport-base p-base">
                  <div class="col gap-tight">
                    <h4 class="text-title-compact">
                      {{ guideTitle }}
                    </h4>
                    <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-base gap-y-1.5 text-xs">
                      <dt class="text-label-muted">
                        {{ t('import.guideFormat') }}
                      </dt>
                      <dd class="text-foreground">
                        {{ allowedFormatsLabel }}
                      </dd>
                      <dt class="text-label-muted">
                        {{ t('import.guideFiles') }}
                      </dt>
                      <dd class="text-foreground">
                        {{ guideFilesText }}
                      </dd>
                      <template v-if="selected.headerRow != null">
                        <dt class="text-label-muted">
                          {{ t('import.guideHeader') }}
                        </dt>
                        <dd class="text-foreground">
                          {{ t('import.guideHeaderValue', { row: selected.headerRow, next: selected.headerRow + 1 }) }}
                        </dd>
                      </template>
                      <template v-if="selected.maxRows != null">
                        <dt class="text-label-muted">
                          {{ t('import.guideMaxRows') }}
                        </dt>
                        <dd class="text-foreground">
                          {{ t('import.guideMaxRowsValue', { count: selected.maxRows.toLocaleString() }) }}
                        </dd>
                      </template>
                      <template v-if="selected.description">
                        <dt class="text-label-muted">
                          {{ t('import.guideRemark') }}
                        </dt>
                        <dd class="wrap-anywhere text-foreground">
                          {{ selected.description }}
                        </dd>
                      </template>
                      <dt class="text-label-muted">
                        {{ t('import.guideWrite') }}
                      </dt>
                      <dd class="text-foreground">
                        {{ t('import.guideWriteValue') }}
                      </dd>
                    </dl>
                  </div>
                </PopoverContent>
              </Popover>
            </template>
            <template #default="{ control }">
              <OptionSelect
                v-bind="control"
                v-model="templateId"
                :options="templateOptions"
                :loading="templates.loading.value"
                :disabled="formLocked || (!templates.loading.value && !templateOptions.length)"
                search-mode="local"
                :placeholder="templates.failed.value
                  ? t('import.loadFailed')
                  : (templates.loading.value || templateOptions.length ? t('common.select') : t('import.noTemplate'))"
              >
                <template #empty>
                  {{ t('import.noMatch') }}
                </template>
              </OptionSelect>
            </template>
          </FormField>

          <FormField v-slot="{ control }" :label="t('import.remark')">
            <InputGroup>
              <InputGroupTextarea
                v-bind="control"
                v-model="remark"
                rows="3"
                maxlength="500"
                :disabled="formLocked"
                :placeholder="t('import.remarkPlaceholder')"
              />
              <InputGroupAddon align="block-end" class="justify-end px-tight pt-0 pb-1.5 text-caption-muted">
                {{ remark.length }} / {{ REMARK_MAX_LENGTH }}
              </InputGroupAddon>
            </InputGroup>
          </FormField>

          <FormField v-slot="{ control }">
            <Button
              ref="dropZone"
              v-bind="control"
              type="button"
              variant="outline"
              :aria-label="t('import.chooseFile')"
              :disabled="isDropDisabled"
              :class="cn(
                'h-auto w-full flex-col gap-tight border-dashed p-base text-center font-normal whitespace-normal',
                isOverDropZone && !isDropDisabled && 'border-primary bg-primary/5 dark:border-primary dark:bg-primary/10',
              )"
              @click="triggerFileDialog"
            >
              <template v-if="maxFilesReached && maxFilesLimit !== null">
                <span class="row-center size-10 shrink-0 rounded-full bg-muted text-muted-foreground">
                  <Ban class="size-5" aria-hidden="true" />
                </span>
                <span class="text-description-muted font-medium">
                  {{ t('import.maxFilesTitle', { count: maxFilesLimit }) }}
                </span>
                <span class="text-caption-muted text-balance">{{ t('import.maxFilesHint') }}</span>
              </template>
              <template v-else>
                <span
                  :class="cn(
                    'row-center size-10 shrink-0 rounded-full transition-colors',
                    isOverDropZone ? 'bg-primary text-primary-foreground' : TONE_CLASS.primary,
                  )"
                >
                  <Upload class="size-5" aria-hidden="true" />
                </span>
                <span v-if="isOverDropZone" class="text-sm">{{ t('import.dropRelease') }}</span>
                <span v-else class="text-sm">
                  {{ t('import.dropFilesHint') }}<span class="font-medium text-primary">{{ t('import.chooseFile') }}</span>
                </span>
                <span class="text-caption-muted text-balance">{{ dropRuleText }}</span>
              </template>
            </Button>
          </FormField>
        </div>

        <aside class="col min-h-56 overflow-hidden rounded-lg surface-raised">
          <div class="row-between shrink-0 border-b divider-soft px-base py-tight">
            <span class="row-inline gap-1.5 text-title-compact">
              {{ t('import.selectedFiles') }}
              <span class="font-normal text-muted-foreground">{{ files.length }}</span>
            </span>
            <Button
              v-if="files.length"
              type="button"
              variant="ghost"
              size="sm"
              class="h-control-tight text-xs text-muted-foreground"
              @click="clearFiles"
            >
              {{ t('common.clear') }}
            </Button>
          </div>

          <div v-if="files.length === 0" class="col flex-1 items-center justify-center gap-tight p-base text-center">
            <FileIcon class="size-6 text-muted-foreground/60" aria-hidden="true" />
            <p class="text-sm font-medium text-foreground/80">
              {{ t('import.noFilesTitle') }}
            </p>
            <p class="text-caption-muted text-balance">
              {{ t('import.noFilesHint') }}
            </p>
          </div>

          <ul v-else class="col max-h-68 scroll-y-fill gap-0.5 p-tight">
            <li
              v-for="(item, index) in files"
              :key="`${item.name}:${item.size}:${item.lastModified}`"
              class="group row gap-tight rounded-md p-tight transition-colors hover:bg-accent"
            >
              <component :is="getFileExtensionIcon(item.name)" class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <div class="col min-w-0 flex-1">
                <span class="truncate text-sm text-foreground" :title="item.name">{{ item.name }}</span>
                <span class="text-caption-muted">{{ formatFileSize(item.size) }}</span>
              </div>
              <div class="row-hover-actions">
                <ActionIconButton :label="t('import.removeFile')" @click="removeFile(index)">
                  <X aria-hidden="true" />
                </ActionIconButton>
              </div>
            </li>
          </ul>

          <div v-if="files.length" class="shrink-0 border-t divider-soft px-base py-tight text-caption-muted">
            {{ joinDisplayParts([
              t('import.totalFiles', { count: files.length }),
              formatFileSize(totalBytes),
              maxFilesReached ? t('import.limitReached') : undefined,
            ]) }}
          </div>
        </aside>
      </div>
    </div>

    <!-- 导入进度和源文件列表 -->
    <div v-else-if="phase === 'processing'" class="col gap-base">
      <div class="col gap-tight">
        <div class="row-between gap-tight text-sm">
          <span class="font-medium text-foreground">{{ processingStatusText }}</span>
          <span class="text-caption-muted">
            {{ trackedTask.task.value && trackedTask.task.value.total > 0
              ? t('import.rowProgress', {
                processed: (trackedTask.task.value.succeeded + trackedTask.task.value.failed).toLocaleString(),
                total: trackedTask.task.value.total.toLocaleString(),
              })
              : t('file.fileCount', { count: displayFiles.length }) }}
          </span>
        </div>
        <Progress :model-value="progressPercent" class="h-2" />
      </div>

      <ul class="divided-list max-h-56 overflow-y-auto rounded-lg surface-raised">
        <li
          v-for="(item, index) in displayFiles"
          :key="`${index}-${item.name}`"
          class="row gap-tight px-base py-tight"
        >
          <component :is="getFileExtensionIcon(item.name)" class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span class="min-w-0 flex-1 truncate text-sm text-foreground" :title="item.name">{{ item.name }}</span>
          <span class="shrink-0 text-caption-muted">{{ formatFileSize(item.size) }}</span>
          <LoaderCircle
            v-if="trackedTask.task.value?.status === TASK_STATUS.RUNNING"
            class="size-4 shrink-0 text-primary motion-safe:animate-spin"
            aria-hidden="true"
          />
          <Clock v-else class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </li>
      </ul>

      <p class="text-caption-muted">
        {{ t('import.backgroundHint') }}
      </p>
    </div>

    <!-- 导入失败后可查看错误明细并重新选择文件 -->
    <div v-else-if="phase === 'failed'" class="col gap-base">
      <dl class="grid grid-cols-2 divide-x divide-border/60 rounded-md surface-muted divider-soft">
        <div class="col min-w-0 px-base py-tight">
          <dt class="text-caption-muted">
            {{ t('import.resultLabel') }}
          </dt>
          <dd class="truncate text-sm font-medium text-destructive" :title="failedResultText">
            {{ failedResultText }}
          </dd>
        </div>
        <div class="col min-w-0 px-base py-tight">
          <dt class="text-caption-muted">
            {{ t('import.dataLabel') }}
          </dt>
          <dd class="truncate text-sm text-foreground" :title="failedSummaryText">
            {{ failedSummaryText }}
          </dd>
        </div>
      </dl>

      <div v-if="taskErrors.length" class="col gap-tight">
        <TaskErrorList :errors="taskErrors" max-height="15rem" compact />
        <p class="text-caption-muted">
          {{ t('import.failedHint') }}
        </p>
      </div>

      <p v-else class="text-description-muted">
        {{ t('import.failedGenericHint') }}
      </p>
    </div>

    <!-- 导入成功后可查看写入结果和任务详情 -->
    <div v-else class="col gap-base">
      <dl class="grid grid-cols-2 divide-x divide-border/60 rounded-md surface-muted divider-soft">
        <div class="col min-w-0 px-base py-tight">
          <dt class="text-caption-muted">
            {{ t('import.resultLabel') }}
          </dt>
          <dd class="truncate text-sm font-medium text-success">
            {{ t('import.resultSucceeded', { count: writtenCount.toLocaleString() }) }}
          </dd>
        </div>
        <div class="col min-w-0 px-base py-tight">
          <dt class="text-caption-muted">
            {{ t('import.durationLabel') }}
          </dt>
          <dd class="truncate text-sm text-foreground">
            {{ durationText }}
          </dd>
        </div>
      </dl>

      <p class="text-description-muted">
        {{ t('import.succeededHint') }}
      </p>
    </div>

    <template #footer>
      <template v-if="phase === 'form'">
        <Button type="button" variant="ghost" size="sm" @click="open = false">
          {{ t('common.cancel') }}
        </Button>
        <LoadingButton
          size="sm"
          :loading="taskSubmit.submitting.value"
          :disabled="!canSubmit"
          @click="submitImport"
        >
          {{ t('import.start') }}
        </LoadingButton>
      </template>

      <template v-else-if="phase === 'processing'">
        <Button type="button" variant="outline" size="sm" @click="runInBackground">
          {{ t('import.runInBackground') }}
        </Button>
      </template>

      <template v-else-if="phase === 'failed'">
        <div v-if="canDownloadError" class="mr-auto row-inline gap-tight">
          <LoadingButton
            variant="outline"
            size="sm"
            :loading="downloadingError"
            @click="downloadErrorFile"
          >
            <template #icon>
              <Download aria-hidden="true" />
            </template>
            {{ t('import.downloadErrorFile') }}
          </LoadingButton>
        </div>
        <Button type="button" variant="ghost" size="sm" @click="open = false">
          {{ t('common.close') }}
        </Button>
        <Button type="button" size="sm" @click="reselectFiles">
          {{ t('import.reselectFiles') }}
        </Button>
      </template>

      <template v-else>
        <Button type="button" variant="outline" size="sm" @click="viewTask">
          {{ t('import.viewTask') }}
        </Button>
        <Button type="button" size="sm" @click="open = false">
          {{ t('import.done') }}
        </Button>
      </template>
    </template>
  </FormDialog>
</template>
