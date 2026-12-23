<script setup lang="ts">
import type { ExportOutputMode, FileFormat, WatermarkLayout } from '@panova/framework/enums'
import type {
  ExportFileCommandParams,
  FileTemplateWatermarkParams,
  WatermarkAngle,
} from '@panova/framework/service/api'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type {
  FileTemplateExportPreviewRequest,
  FileTemplateExportRecord,
  FileTemplateExportSubmit,
} from '../types'
import { ChevronLeft, ChevronRight, Eye, Printer, RotateCw } from '@lucide/vue'
import { LoadingState } from '@panova/framework/components/feedback'
import { FormDialog, FormField, LabeledCheckbox } from '@panova/framework/components/form'
import { EXPORT_OUTPUT_MODE, FILE_FORMAT, FILE_TEMPLATE_TYPE, WATERMARK_LAYOUT } from '@panova/framework/enums'
import { DEFAULT_LOCALE } from '@panova/framework/locales'
import { toBizError } from '@panova/framework/service/request-error'
import { useAppStore } from '@panova/framework/stores/app'
import { useAuthStore } from '@panova/framework/stores/auth'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { NoticeBar } from '@panova/ui/components/ui-ext/notice-bar'
import { SegmentedButtonGroup } from '@panova/ui/components/ui-ext/segmented-button-group'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { Button } from '@panova/ui/components/ui/button'
import { Skeleton } from '@panova/ui/components/ui/skeleton'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useRaceGuard } from '@panova/utils/composables/useRaceGuard'
import { joinDisplayParts } from '@panova/utils/display'
import { toNullableText } from '@panova/utils/value'
import { isCancel } from 'axios'
import { computed, defineAsyncComponent, onScopeDispose, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { readPreferredExportFormat, savePreferredExportFormat, useExportTask } from '../composables/useExportTask'
import {
  buildExportLocaleOptions,
  collectTemplateLocales,
  findTemplateVariant,
  pickDefaultExportLocale,
  sortExportFormats,
  useExportTemplates,
} from '../composables/useExportTemplates'
import { exportFileName } from '../utils/file-format'

// 配置单据导出的格式、语言和 PDF 选项，按需预览勾选的单据
defineOptions({ name: 'FileTemplateExportDialog' })

const props = defineProps<{
  /** 业务模块，例如 sales */
  businessModule: string
  /** 模块内的业务类型，例如 order */
  businessType: string
  /** 按勾选顺序排列的单据 */
  records: readonly FileTemplateExportRecord[]
  /** 由快速弹层带入的预设导出语言 */
  initialLocale?: string
  /** 由外部带入的预设模板编码 */
  initialTemplateCode?: string
  /** 预览单张单据的回调 */
  preview: FileTemplateExportPreviewRequest
  /** 提交单据导出任务回调 */
  submit: FileTemplateExportSubmit
}>()

/** 弹框开关 */
const open = defineModel<boolean>('open', { required: true })

const { t } = useI18n()

/** 应用状态与界面语言 */
const appStore = useAppStore()

/** 当前身份与用户资料 */
const authStore = useAuthStore()

/** 首次预览时再加载文件预览器 */
const FileContentPreview = defineAsyncComponent(() =>
  import('@panova/framework/components/business-file').then(module => module.FileContentPreview),
)

/** 当前业务的单据模板列表 */
const templates = useExportTemplates(
  () => ({ businessModule: props.businessModule, businessType: props.businessType }),
  FILE_TEMPLATE_TYPE.DOCUMENT,
)

/** 任务提交与单次份数上限校验 */
const exportTask = useExportTask(() => {
  open.value = false
})

/** 打开弹框时保留所选单据及其顺序，避免列表变化影响本次导出 */
const fixedRecords = shallowRef<readonly FileTemplateExportRecord[]>([])

/** 所选模板编码 */
const templateCode = shallowRef('')

/** 所选导出语言 */
const exportLocale = shallowRef<string>(DEFAULT_LOCALE)

/** 所选导出格式 */
const formats = ref<FileFormat[]>([])

/** 多条且仅选 PDF 时的输出方式 */
const outputMode = ref<ExportOutputMode>(EXPORT_OUTPUT_MODE.EACH)

/** PDF 水印文字 */
const watermarkText = ref('')

/** PDF 水印样式 */
const watermarkLayout = ref<WatermarkLayout>(WATERMARK_LAYOUT.TILE)

/** PDF 水印角度 */
const watermarkAngle = ref<WatermarkAngle>(30)

/** PDF 打开密码 */
const password = ref('')

/** 当前预览记录下标 */
const previewIndex = ref(0)

/** 只保留最后一次预览的结果 */
const previewGuard = useRaceGuard()

/** 用户是否已请求过预览，用于决定切换单据时是否自动加载 */
const { state: hasPreviewAttempt, setTrue: markPreviewAttempted, setFalse: resetPreviewAttempt } = useBoolean()

/** 水印改动后提示用户手动刷新预览 */
const { state: previewStale, setTrue: markPreviewStale, setFalse: clearPreviewStale } = useBoolean()

/** 正在准备打印 */
const { state: printing } = useBoolean()

/** 已生成的预览文件 */
const previewFile = shallowRef<Nullable<File>>(null)

/** 预览错误信息 */
const previewError = ref('')

/** 文件预览组件引用 */
const viewer = useTemplateRef<InstanceType<typeof FileContentPreview>>('viewer')

let previewController: Nullable<AbortController> = null

/** 所选模板 */
const selected = computed(() =>
  templates.options.value.find(template => template.code === templateCode.value),
)

/** 汇总所有模板支持的导出语言 */
const templateLocales = computed(() => collectTemplateLocales(templates.options.value))

/** 所选模板在当前导出语言下的版本 */
const selectedVariant = computed(() =>
  selected.value
    ? findTemplateVariant(selected.value, exportLocale.value)
    : undefined,
)

/** 当前语言版本支持的格式列表 */
const availableFormats = computed(() =>
  sortExportFormats((selectedVariant.value?.formats ?? []).map(format => format.fileFormat)),
)

/** 是否只选了 PDF */
const onlyPdf = computed(() =>
  formats.value.length === 1 && formats.value[0] === FILE_FORMAT.PDF,
)

/** 是否选中了 PDF */
const includesPdf = computed(() => formats.value.includes(FILE_FORMAT.PDF))

/** 多条单据且仅选 PDF 时才展示输出方式 */
const showOutputMode = computed(() => fixedRecords.value.length > 1 && onlyPdf.value)

/** 是否将所选单据合并为一份 PDF */
const isMergedPdf = computed(() =>
  showOutputMode.value && outputMode.value === EXPORT_OUTPUT_MODE.MERGED_PDF,
)

/** 是否超出单次导出单据份数上限 */
const overDocumentLimit = computed(() =>
  fixedRecords.value.length > exportTask.maxExportDocuments.value,
)

/** 当前正在预览的单据 */
const currentPreviewRecord = computed(() => fixedRecords.value[previewIndex.value])

/** 仅选中 1 种格式且有单据时才能生成预览 */
const canPreview = computed(() =>
  Boolean(selected.value && selectedVariant.value && formats.value.length === 1 && currentPreviewRecord.value),
)

/** 只列出所选语言下可用的模板和格式 */
const templateOptions = computed<SelectOption<string>[]>(() =>
  templates.options.value.flatMap((template) => {
    const variant = findTemplateVariant(template, exportLocale.value)

    if (!variant)
      return []

    const formatHints = sortExportFormats(variant.formats.map(item => item.fileFormat))
      .map(format => t(`file.template.format.${format}`))

    return [
      {
        value: template.code,
        label: variant.name || template.code,
        hint: joinDisplayParts(formatHints),
        searchText: [variant.name, template.name, template.code].join(' '),
      },
    ]
  }),
)

/** 导出语言切换选项 */
const localeOptions = computed(() => buildExportLocaleOptions(templateLocales.value, t, false))

/** 输出方式选项 */
const outputModeOptions = computed<SelectOption<ExportOutputMode>[]>(() => [
  {
    value: EXPORT_OUTPUT_MODE.EACH,
    label: t('export.outputModeEach'),
  },
  {
    value: EXPORT_OUTPUT_MODE.MERGED_PDF,
    label: t('export.outputModeMergedPdf'),
  },
])

/** 输出方式下方辅助说明 */
const outputModeHint = computed(() =>
  outputMode.value === EXPORT_OUTPUT_MODE.MERGED_PDF
    ? t('export.outputModeMergedHint')
    : t('export.outputModeEachHint'),
)

/** 水印样式选项 */
const watermarkLayoutOptions = computed<SelectOption<WatermarkLayout>[]>(() => [
  {
    value: WATERMARK_LAYOUT.TILE,
    label: t('export.watermarkLayoutTile'),
  },
  {
    value: WATERMARK_LAYOUT.CENTER,
    label: t('export.watermarkLayoutCenter'),
  },
])

/** 水印角度选项 */
const watermarkAngleOptions: readonly SelectOption<WatermarkAngle>[] = [
  { value: 0, label: '0°' },
  { value: 30, label: '30°' },
  { value: 45, label: '45°' },
]

/** 未生成预览时的提示文案 */
const previewHintText = computed(() => {
  if (!selected.value || !selectedVariant.value) {
    return t('export.noTemplate')
  }
  if (formats.value.length === 0) {
    return t('export.selectFormatHint')
  }
  if (formats.value.length > 1) {
    return t('export.singleFormatPreviewHint')
  }
  return t('export.previewRecordHint', { index: previewIndex.value + 1 })
})

/** 按当前选项估算的导出文件数量和格式 */
const footerSummary = computed(() => {
  if (!selectedVariant.value || formats.value.length === 0 || fixedRecords.value.length === 0) {
    return ''
  }
  if (isMergedPdf.value) {
    return t('export.summaryMergedPdf')
  }

  const totalFiles = fixedRecords.value.length * formats.value.length

  if (totalFiles === 1) {
    return t('export.summarySingleFile', {
      format: t(`file.template.format.${formats.value[0]}`),
    })
  }
  if (formats.value.length === 1) {
    return t('export.summaryZipFormat', {
      count: fixedRecords.value.length,
      format: t(`file.template.format.${formats.value[0]}`),
    })
  }
  return t('export.summaryZipMultiple', { count: totalFiles })
})

/**
 * 默认选中本地记录的常用格式，不可用时选中当前语言下的第一种格式
 *
 * @param available 当前语言版本支持的所有格式
 * @param code 模板编码
 * @returns 初始格式数组
 */
function pickInitialFormats(available: readonly FileFormat[], code: string): FileFormat[] {
  if (available.length === 0) {
    return []
  }

  const preferred = readPreferredExportFormat(
    props.businessModule,
    props.businessType,
    code,
    authStore.userProfile?.id,
  )

  if (preferred && available.includes(preferred)) {
    return [preferred]
  }
  return [available[0]!]
}

/**
 * 切换某种格式的勾选状态
 *
 * @param format 目标格式
 * @param checked 是否勾选
 */
function toggleFormat(format: FileFormat, checked: boolean) {
  formats.value = availableFormats.value.filter(candidate =>
    candidate === format
      ? checked
      : formats.value.includes(candidate),
  )
}

/**
 * 生成水印配置，水印文字为空时返回 null
 *
 * @returns 水印对象或 null
 */
function buildWatermarkParams(): Nullable<FileTemplateWatermarkParams> {
  const text = toNullableText(watermarkText.value)

  if (!text) {
    return null
  }
  return {
    text,
    layout: watermarkLayout.value,
    angle: watermarkAngle.value,
  }
}

/** 取消进行中的预览请求并清理结果 */
function clearPreview() {
  previewController?.abort()
  previewController = null
  previewGuard.invalidate()
  previewFile.value = null
  previewError.value = ''
  resetPreviewAttempt()
  clearPreviewStale()
}

/**
 * 按所选格式预览当前单据，一次只能预览一种格式
 */
async function runPreview() {
  // 1. 确认已选单据且只选了一种格式，再取消上次请求并清空预览
  const record = currentPreviewRecord.value

  const format = formats.value[0]

  if (!selected.value || !selectedVariant.value || !record || formats.value.length !== 1 || !format) {
    return
  }

  previewController?.abort()
  previewGuard.invalidate()
  previewFile.value = null
  previewError.value = ''
  markPreviewAttempted()
  clearPreviewStale()

  // 2. 按导出语言准备预览参数，仅 PDF 需要水印配置
  previewController = new AbortController()

  const { signal } = previewController

  const isPdf = format === FILE_FORMAT.PDF

  const params: ExportFileCommandParams = {
    templateCode: selected.value.code,
    format,
    locale: exportLocale.value,
    watermark: isPdf
      ? buildWatermarkParams()
      : null,
  }

  const fallbackName = exportFileName([selectedVariant.value.name, record.no], format)

  // 3. 只显示最新请求返回的预览，主动取消时不报错
  await previewGuard.run(async (isStale) => {
    try {
      const { blob, fileName: servedName } = await props.preview(record.id, params, signal)

      if (!isStale() && !signal.aborted) {
        previewFile.value = new File([blob], servedName ?? fallbackName, { type: blob.type })
      }
    }
    catch (error) {
      if (isStale() || signal.aborted || isCancel(error)) {
        return
      }
      previewError.value = toBizError(error)?.message ?? t('http.operationFailed')
    }
  })
}

/**
 * 已经预览过且仍满足预览条件时，切换单据后自动加载新预览
 *
 * @param delta 位移步长，-1 或 1
 */
function stepPreviewRecord(delta: -1 | 1) {
  const nextIndex = previewIndex.value + delta

  if (nextIndex < 0 || nextIndex >= fixedRecords.value.length) {
    return
  }
  previewIndex.value = nextIndex
  if (hasPreviewAttempt.value && canPreview.value) {
    void runPreview()
  }
}

/** 打印当前已加载的预览文档 */
async function printFile() {
  const current = viewer.value

  if (!current?.canPrint || printing.value) {
    return
  }
  printing.value = true
  try {
    await current.printPreview()
  }
  finally {
    printing.value = false
  }
}

/** 重置表单和预览状态 */
function resetState() {
  clearPreview()
  templates.reset()
  fixedRecords.value = []
  templateCode.value = ''
  exportLocale.value = DEFAULT_LOCALE
  formats.value = []
  outputMode.value = EXPORT_OUTPUT_MODE.EACH
  watermarkText.value = ''
  watermarkLayout.value = WATERMARK_LAYOUT.TILE
  watermarkAngle.value = 30
  password.value = ''
  previewIndex.value = 0
}

watch(open, async (value) => {
  resetState()
  if (!value) {
    return
  }
  fixedRecords.value = [...props.records]
  previewIndex.value = 0

  const rows = await templates.load()

  if (!rows || !open.value) {
    return
  }

  exportLocale.value = pickDefaultExportLocale(templateLocales.value, props.initialLocale, appStore.locale)

  const preferredTemplate = templateOptions.value.find(option => option.value === props.initialTemplateCode)

  templateCode.value = preferredTemplate?.value ?? templateOptions.value[0]?.value ?? ''
}, { immediate: true })

// 切换模板时沿用当前导出语言，并同步可用格式
watch(templateCode, () => {
  clearPreview()
  formats.value = pickInitialFormats(availableFormats.value, templateCode.value)
  outputMode.value = EXPORT_OUTPUT_MODE.EACH
})

// 切换语言时保留仍受支持的格式，否则回退为默认格式
watch(exportLocale, () => {
  clearPreview()

  if (!selectedVariant.value) {
    templateCode.value = templateOptions.value[0]?.value ?? ''
    return
  }

  const nextAvailable = availableFormats.value

  const retained = formats.value.filter(format => nextAvailable.includes(format))

  formats.value = retained.length > 0
    ? retained
    : pickInitialFormats(nextAvailable, templateCode.value)
})

// 切换格式时清空预览，只有单选 PDF 才能合并
watch(formats, () => {
  clearPreview()
  if (!onlyPdf.value) {
    outputMode.value = EXPORT_OUTPUT_MODE.EACH
  }
})

// 修改水印后只标记预览已过期，等用户手动刷新
watch([watermarkText, watermarkLayout, watermarkAngle], () => {
  if (previewFile.value != null) {
    markPreviewStale()
  }
})

onScopeDispose(resetState)

/** 提交单据导出任务，完成后自动下载 */
async function submitExport() {
  if (!selected.value || !selectedVariant.value || formats.value.length === 0 || fixedRecords.value.length === 0) {
    return
  }

  if (formats.value.length === 1 && formats.value[0]) {
    savePreferredExportFormat(
      props.businessModule,
      props.businessType,
      selected.value.code,
      formats.value[0],
      authStore.userProfile?.id,
    )
  }

  const pdfSelected = includesPdf.value

  await exportTask.submitDocumentExport(
    () => props.submit({
      templateCode: selected.value!.code,
      locale: exportLocale.value,
      formats: formats.value,
      outputMode: showOutputMode.value
        ? outputMode.value
        : EXPORT_OUTPUT_MODE.EACH,
      recordIds: fixedRecords.value.map(record => record.id),
      brand: null,
      customFields: {},
      watermark: pdfSelected
        ? buildWatermarkParams()
        : null,
      password: pdfSelected
        ? toNullableText(password.value)
        : null,
    }),
    {
      count: fixedRecords.value.length,
      message: t('export.submitted'),
    },
  )
}
</script>

<template>
  <FormDialog
    v-model:open="open"
    :title="t('export.documentTitle')"
    :description="t('export.selectedCount', { count: fixedRecords.length })"
    width="2xl"
    content-class="col min-h-0 p-base"
    :loading="exportTask.submitting.value"
    :ok-disabled="!selected || !selectedVariant || formats.length === 0 || fixedRecords.length === 0 || overDocumentLimit"
    :ok-text="t('export.start')"
    :auto-focus="false"
    @submit="submitExport"
  >
    <div class="grid min-h-0 flex-1 gap-loose md:grid-cols-[minmax(0,25rem)_minmax(0,1fr)]">
      <div class="col gap-base">
        <NoticeBar
          v-if="overDocumentLimit"
          tone="warning"
          variant="bordered"
        >
          {{ t('export.tooManyDocuments', { max: exportTask.maxExportDocuments.value }) }}
        </NoticeBar>

        <FormField
          v-slot="{ control }"
          layout="horizontal"
          :label="t('export.template')"
          :hint="selectedVariant?.description ?? undefined"
          :inline-hint="false"
        >
          <OptionSelect
            v-bind="control"
            v-model="templateCode"
            :options="templateOptions"
            :loading="templates.loading.value"
            :disabled="!templates.loading.value && templateOptions.length === 0"
            search-mode="local"
            :placeholder="templates.loading.value || templateOptions.length > 0 ? t('common.select') : t('export.noTemplate')"
          >
            <template #empty>
              {{ t('export.noMatch') }}
            </template>
          </OptionSelect>
        </FormField>

        <FormField
          v-if="localeOptions.length > 1"
          v-slot="{ control }"
          layout="horizontal"
          :label="t('export.language')"
        >
          <SegmentedButtonGroup
            v-bind="control"
            v-model="exportLocale"
            role="group"
            :options="localeOptions"
            class="w-fit max-w-full overflow-x-auto"
          />
        </FormField>

        <FormField
          v-if="availableFormats.length > 0"
          v-slot="{ control }"
          layout="horizontal"
          :label="t('export.format')"
        >
          <div v-bind="control" role="group" class="row min-h-control flex-wrap gap-x-base gap-y-tight">
            <LabeledCheckbox
              v-for="format in availableFormats"
              :key="format"
              :model-value="formats.includes(format)"
              :label="t(`file.template.format.${format}`)"
              @update:model-value="checked => toggleFormat(format, checked)"
            />
          </div>
        </FormField>

        <FormField
          v-if="showOutputMode"
          v-slot="{ control }"
          layout="horizontal"
          :label="t('export.outputModeLabel')"
          :hint="outputModeHint"
          :inline-hint="false"
        >
          <SegmentedButtonGroup
            v-bind="control"
            v-model="outputMode"
            role="group"
            :options="outputModeOptions"
            class="w-fit max-w-full overflow-x-auto"
          />
        </FormField>

        <template v-if="includesPdf">
          <FormField
            v-slot="{ control }"
            layout="horizontal"
            :label="t('export.watermarkLabel')"
          >
            <TextInput
              v-bind="control"
              v-model="watermarkText"
              :placeholder="t('export.watermarkPlaceholder')"
              clearable
            />
          </FormField>

          <FormField
            v-slot="{ control }"
            layout="horizontal"
            :label="t('export.watermarkLayoutLabel')"
          >
            <SegmentedButtonGroup
              v-bind="control"
              v-model="watermarkLayout"
              role="group"
              :options="watermarkLayoutOptions"
              class="w-fit max-w-full overflow-x-auto"
            />
          </FormField>

          <FormField
            v-slot="{ control }"
            layout="horizontal"
            :label="t('export.watermarkAngleLabel')"
          >
            <SegmentedButtonGroup
              v-bind="control"
              v-model="watermarkAngle"
              role="group"
              :options="watermarkAngleOptions"
              class="w-fit max-w-full overflow-x-auto"
            />
          </FormField>

          <FormField
            v-slot="{ control }"
            layout="horizontal"
            :label="t('export.pdfPasswordLabel')"
            :hint="t('export.openPasswordHint')"
            :inline-hint="false"
          >
            <TextInput
              v-bind="control"
              v-model="password"
              type="password"
              autocomplete="new-password"
              :placeholder="t('export.pdfPasswordPlaceholder')"
            />
          </FormField>
        </template>
      </div>

      <section
        class="col min-h-96 min-w-0 overflow-hidden rounded-lg border"
        :aria-label="t('export.preview')"
      >
        <div class="row-between shrink-0 gap-tight border-b bg-muted/30 px-base py-tight">
          <div class="row min-w-0 gap-tight">
            <span class="shrink-0 text-title-compact">{{ t('export.preview') }}</span>
            <div v-if="fixedRecords.length > 0" class="row min-w-0 gap-1">
              <ActionIconButton
                v-if="fixedRecords.length > 1"
                :label="t('export.prevRecord')"
                :disabled="previewIndex <= 0 || previewGuard.loading.value"
                @click="stepPreviewRecord(-1)"
              >
                <ChevronLeft aria-hidden="true" />
              </ActionIconButton>
              <span class="truncate text-sm font-medium" :title="currentPreviewRecord?.no">
                {{ currentPreviewRecord?.no }}
              </span>
              <span v-if="fixedRecords.length > 1" class="shrink-0 text-caption-muted">
                {{ `${previewIndex + 1} / ${fixedRecords.length}` }}
              </span>
              <ActionIconButton
                v-if="fixedRecords.length > 1"
                :label="t('export.nextRecord')"
                :disabled="previewIndex >= fixedRecords.length - 1 || previewGuard.loading.value"
                @click="stepPreviewRecord(1)"
              >
                <ChevronRight aria-hidden="true" />
              </ActionIconButton>
            </div>
          </div>

          <div v-if="hasPreviewAttempt" class="row shrink-0 gap-tight">
            <Button
              type="button"
              size="sm"
              :variant="previewStale ? 'default' : 'ghost'"
              :disabled="!canPreview || previewGuard.loading.value"
              @click="runPreview"
            >
              <RotateCw class="size-3.5" :class="previewGuard.loading.value && 'motion-safe:animate-spin'" aria-hidden="true" />
              {{ t('export.refreshPreview') }}
            </Button>
            <LoadingButton
              size="sm"
              variant="outline"
              :loading="printing"
              :disabled="!viewer?.canPrint"
              @click="printFile"
            >
              <template #icon>
                <Printer aria-hidden="true" />
              </template>
              {{ t('file.print') }}
            </LoadingButton>
          </div>
        </div>

        <div class="col min-h-0 flex-1 overflow-hidden">
          <LoadingState v-if="previewGuard.loading.value" kind="form" :rows="6" class="p-base" />

          <div v-else-if="previewError" role="alert" class="col items-start gap-tight p-base">
            <p class="text-sm font-medium">
              {{ t('export.previewFailed') }}
            </p>
            <p class="text-caption-muted wrap-anywhere">
              {{ previewError }}
            </p>
            <Button type="button" size="sm" variant="outline" @click="runPreview">
              {{ t('common.retry') }}
            </Button>
          </div>

          <FileContentPreview
            v-else-if="previewFile"
            ref="viewer"
            :file="previewFile"
            fill
            export-preview
          />

          <div v-else class="relative col flex-1 items-center justify-center gap-base bg-muted/20 p-loose">
            <div class="col w-full max-w-md gap-tight opacity-50" aria-hidden="true">
              <Skeleton class="h-5 w-1/3" />
              <Skeleton class="h-3 w-full" />
              <Skeleton class="h-3 w-5/6" />
              <Skeleton class="h-3 w-4/6" />
            </div>
            <div class="col items-center gap-tight">
              <Button
                type="button"
                variant="outline"
                size="sm"
                :disabled="!canPreview"
                @click="runPreview"
              >
                <Eye class="size-4" aria-hidden="true" />
                {{ t('export.generatePreview') }}
              </Button>
              <p class="text-center text-caption-muted">
                {{ previewHintText }}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>

    <template v-if="footerSummary" #footer-before>
      <span class="text-caption-muted">{{ footerSummary }}</span>
    </template>
  </FormDialog>
</template>
