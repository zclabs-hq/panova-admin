<script setup lang="ts">
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { UseFileTemplatePageReturn } from '../composables/useFileTemplatePage'
import type { DatasetTemplateFormValues } from '../shared'
import { ChevronRight, Download, Eye, LockKeyhole, Paperclip, Upload } from '@lucide/vue'
import { detectDatasetFormat } from '@panova/framework/components/file-template'
import { FormField, FormGrid, FormSection, FormSheet, StatusSwitch } from '@panova/framework/components/form'
import { FILE_FORMAT, FILE_TEMPLATE_TYPE } from '@panova/framework/enums'
import { fieldErrors, focusFirstInvalidField, toDynamicSchema } from '@panova/framework/lib/form'
import { SUPPORTED_LOCALES } from '@panova/framework/locales'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { Button } from '@panova/ui/components/ui/button'
import { Checkbox } from '@panova/ui/components/ui/checkbox'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@panova/ui/components/ui/collapsible'
import { Switch } from '@panova/ui/components/ui/switch'
import { Textarea } from '@panova/ui/components/ui/textarea'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { joinDisplayParts } from '@panova/utils/display'
import { formatFileSize } from '@panova/utils/file'
import { revalidateLogic, useForm } from '@tanstack/vue-form'
import { useFileDialog } from '@vueuse/core'
import { computed, shallowRef, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useDatasetTemplateFormSchema } from '../form/schema'
import {
  addableDatasetLocales,
  buildDatasetCreateParams,
  buildDatasetPreviewParams,
  buildDatasetUpdateParams,
  createDatasetForm,
  DATASET_SPAN_PRESETS,
  normalizeDatasetColumns,
  pickDatasetTemplateForm,
  preferredGroupRecord,
} from '../shared'
import FileTemplatePreviewSheet from './FileTemplatePreviewSheet.vue'

// 编辑数据模板，识别 Excel 或 CSV 的列，设置导出列和时间范围并预览
defineOptions({ name: 'FileTemplateDatasetSheet' })

const props = defineProps<Props>()

interface Props {
  /** 文件模板页状态 */
  ctx: UseFileTemplatePageReturn
}

const { t, locale: uiLocale } = useI18n()

/** 新增与编辑流程 */
const formAction = props.ctx.form

/** 表单字段关联的稳定 ID */
const formId = useId()

/** 最近一次识别时未匹配到业务字段的占位符 */
const unknownPlaceholders = shallowRef<string[]>([])

/** 示例预览抽屉打开状态 */
const { state: previewOpen, setTrue: showPreviewSheet, setFalse: hidePreviewSheet } = useBoolean()

/** 当前打开的是否为数据模板抽屉 */
const open = computed({
  get: () => formAction.open.value && props.ctx.activeTemplateType.value === FILE_TEMPLATE_TYPE.DATASET,
  set: (value) => {
    if (!value) {
      formAction.handleCloseSheet()
    }
  },
})

/** 只有新建模板组时才能选择业务、填写编码 */
const creatingGroup = computed(() => formAction.mode.value === 'create' && !props.ctx.activeGroup.value)

/** 按新建或编辑模式初始化数据模板表单 */
function buildDefault(): DatasetTemplateFormValues {
  if (formAction.mode.value === 'edit' && formAction.row.value) {
    return pickDatasetTemplateForm(formAction.row.value)
  }

  const business = props.ctx.datasetBusinessOptions.value.some(option => option.value === props.ctx.businessFilter.value)
    ? props.ctx.businessFilter.value
    : ''

  const defaultTimeField = business
    ? (props.ctx.datasetTimeFields(business)[0]?.key ?? '')
    : ''

  return createDatasetForm(props.ctx.activeGroup.value, business, uiLocale.value, defaultTimeField)
}

/** 单独保存时间字段是否必填，避免校验规则和表单值相互依赖 */
const { state: requireTimeField, setValue: setRequireTimeField } = useBoolean()

/** 数据模板提交表单 */
const form = useForm({
  onSubmitInvalid: () => { void focusFirstInvalidField(formId) },
  defaultValues: buildDefault(),
  canSubmitWhenInvalid: true,
  validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
  validators: {
    onDynamic: toDynamicSchema(useDatasetTemplateFormSchema(requireTimeField)),
  },
  onSubmit: ({ value }) => {
    if (formAction.mode.value === 'edit' && formAction.row.value) {
      void formAction.handleSubmit({
        kind: 'edit',
        params: buildDatasetUpdateParams(formAction.row.value, value),
      })
      return
    }
    void formAction.handleSubmit({
      kind: 'create',
      params: buildDatasetCreateParams(value),
    })
  },
})

/** 当前表单值 */
const values = form.useStore(state => state.values)

/** 当前业务可选的时间字段 */
const currentTimeFields = computed(() => props.ctx.datasetTimeFields(values.value.business))

watch(currentTimeFields, (fields) => {
  setRequireTimeField(fields.length > 0)
}, { immediate: true })

watch(open, (visible) => {
  unknownPlaceholders.value = []
  if (visible) {
    form.reset(buildDefault())
    return
  }
  hidePreviewSheet()
  props.ctx.preview.close()
}, { flush: 'sync' })

watch([
  open,
  () => values.value.business,
], ([visible, business]) => {
  if (visible) {
    props.ctx.syncSheetContext(business, FILE_TEMPLATE_TYPE.DATASET)
  }
}, { immediate: true })

// 新建模板时，时间字段加载完成后默认选中第一项，保留用户已有的选择
watch([
  open,
  currentTimeFields,
], ([visible, fields]) => {
  if (visible && !values.value.timeField && fields.length > 0 && formAction.mode.value === 'create') {
    form.setFieldValue('timeField', fields[0]?.key ?? '')
  }
})

/** 抽屉标题 */
const title = computed(() => {
  if (creatingGroup.value) {
    return t('page.system.fileTemplate.createDataset')
  }
  if (formAction.mode.value === 'create') {
    const groupName = props.ctx.activeGroup.value
      ? (preferredGroupRecord(props.ctx.activeGroup.value, uiLocale.value)?.displayName ?? '')
      : ''

    return t('page.system.fileTemplate.addVariantTitle', { name: groupName })
  }

  return joinDisplayParts([
    t('file.template.type.DATASET'),
    formAction.row.value?.displayName ?? '',
    props.ctx.localeLabel(values.value.locale),
  ])
})

/** 编辑时保留原语言，新增时只列出该组尚未配置的语言 */
const localeOptions = computed<SelectOption<string>[]>(() => {
  const candidates = formAction.mode.value === 'edit'
    ? [values.value.locale]
    : props.ctx.activeGroup.value
      ? addableDatasetLocales(props.ctx.activeGroup.value)
      : [...SUPPORTED_LOCALES]

  return candidates.map(code => ({
    value: code,
    label: props.ctx.localeLabel(code),
  }))
})

/** 时间字段下拉选项 */
const timeFieldOptions = computed<SelectOption<string>[]>(() => currentTimeFields.value.map(item => ({
  value: item.key,
  label: item.label,
  hint: item.key,
})))

/** 业务可用占位符清单，供编写数据模板最后一行时参考 */
const referenceFields = computed(() => Object.entries(props.ctx.exportFields.value?.variables ?? {}).map(([path, type]) => ({
  path,
  label: props.ctx.exportFields.value?.labels?.[path] ?? path,
  isList: type === 'java.util.List',
})))

/**
 * 最长跨度快捷选项文案
 *
 * @param preset 预设天数
 * @returns 预设天数的显示文本
 */
function spanPresetLabel(preset: Nullable<number>): string {
  if (preset == null) {
    return t('page.system.fileTemplate.dataset.unlimited')
  }
  if (preset === 365) {
    return t('page.system.fileTemplate.dataset.oneYear')
  }
  return t('page.system.fileTemplate.dataset.daysOption', { count: preset })
}

/**
 * 将字段路径包在花括号内，避免与 Vue 模板的插值语法冲突
 *
 * @param path 字段路径
 * @returns 带单层大括号的占位符
 */
function formatPlaceholderToken(path: string): string {
  return `{${path}}`
}

/**
 * 切换业务时清空旧文件和列配置，并选用新业务的首个时间字段
 *
 * @param selected 选中的业务编码
 */
function handleBusinessChange(selected: unknown) {
  const next = typeof selected === 'string'
    ? selected
    : ''

  form.setFieldValue('business', next)
  form.setFieldValue('fileId', '')
  form.setFieldValue('fileName', '')
  form.setFieldValue('fileSize', '')
  form.setFieldValue('fileFormat', '')
  form.setFieldValue('columns', [])
  unknownPlaceholders.value = []

  const firstTimeField = next
    ? (props.ctx.datasetTimeFields(next)[0]?.key ?? '')
    : ''

  form.setFieldValue('timeField', firstTimeField)
}

/**
 * 将列改为必选时，同时设为默认导出
 *
 * @param index 列索引
 * @param optional 是否允许导出时取消勾选
 */
function handleColumnOptionalChange(index: number, optional: boolean) {
  const next = values.value.columns.map((column, i) =>
    i === index
      ? { ...column, optional }
      : column)

  form.setFieldValue('columns', normalizeDatasetColumns(next))
}

/**
 * 设置导出时是否默认勾选该列
 *
 * @param index 列索引
 * @param defaultSelected 是否默认导出
 */
function handleColumnDefaultChange(index: number, defaultSelected: boolean) {
  const next = values.value.columns.map((column, i) =>
    i === index
      ? { ...column, defaultSelected }
      : column)

  form.setFieldValue('columns', normalizeDatasetColumns(next))
}

/** 选择数据模板文件（Excel 或 CSV） */
const { open: openFileDialog, onChange: onFileSelected } = useFileDialog({ multiple: false, reset: true })

onFileSelected(async (selected) => {
  const file = selected?.[0]

  const stillOpen = formAction.captureOpen()

  if (!file) {
    return
  }

  const detected = detectDatasetFormat(file.name)

  if (!detected) {
    toast.error(t('page.system.fileTemplate.dataset.unsupportedFormat'))
    return
  }
  if (!values.value.business) {
    toast.error(t('page.system.fileTemplate.dataset.selectBusinessFirst'))
    return
  }

  const outcome = await props.ctx.uploadAndInspectDataset(file, values.value.business)

  if (outcome && stillOpen()) {
    unknownPlaceholders.value = outcome.inspect.unknownPlaceholders
    form.setFieldValue('fileFormat', detected)
    form.setFieldValue('fileId', outcome.file.id)
    form.setFieldValue('fileName', outcome.file.originalName)
    form.setFieldValue('fileSize', String(outcome.file.sizeBytes ?? file.size))
    form.setFieldValue('columns', normalizeDatasetColumns(outcome.inspect.columns))
    void form.validateField('fileId', 'change')
    void form.validateField('columns', 'change')
  }
})

/** 生成数据模板示例预览，不保存草稿 */
function handlePreview() {
  const format = values.value.fileFormat || FILE_FORMAT.XLSX

  const name = `${values.value.code || 'dataset'}.${format.toLowerCase()}`

  const params = buildDatasetPreviewParams(values.value)

  showPreviewSheet()
  void props.ctx.preview.show(
    {
      ...params,
      id: formAction.mode.value === 'edit'
        ? formAction.row.value?.id
        : undefined,
    },
    name,
  )
}

/** 关闭示例预览抽屉并中止进行中的预览请求 */
function handleClosePreviewSheet() {
  hidePreviewSheet()
  props.ctx.preview.close()
}

/** 编辑时下载已保存的数据模板原件 */
function handleDownload() {
  const row = formAction.row.value

  if (row && props.ctx.activeGroup.value) {
    props.ctx.download(props.ctx.activeGroup.value, row)
  }
}
</script>

<template>
  <FormSheet
    v-model:open="open"
    :content-id="formId"
    :title="title"
    :loading="formAction.submitting.value"
    width="lg"
    :ok-disabled="props.ctx.uploading.value"
    @submit="form.handleSubmit()"
  >
    <div class="col gap-loose">
      <FormSection :title="t('form.section.basic')">
        <FormGrid>
          <form.Field name="business">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('page.system.fileTemplate.column.business')"
                required
                :errors="fieldErrors(field)"
              >
                <OptionSelect
                  v-bind="control"
                  :model-value="field.state.value"
                  :options="props.ctx.datasetBusinessOptions.value"
                  :disabled="!creatingGroup"
                  search-mode="local"
                  :placeholder="t('fields.selectPlaceholder', { label: t('page.system.fileTemplate.column.business') })"
                  @update:model-value="handleBusinessChange"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="code">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('fields.code')"
                :hint="creatingGroup ? t('page.system.fileTemplate.form.codeHint') : ''"
                inline-hint
                required
                :errors="fieldErrors(field)"
              >
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :disabled="!creatingGroup"
                  :placeholder="t('fields.inputPlaceholder', { label: t('fields.code') })"
                  @update:model-value="(v) => field.handleChange(String(v))"
                  @blur="field.handleBlur"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="locale">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('page.system.fileTemplate.column.locales')"
                :hint="t('page.system.fileTemplate.form.localeLockedHint')"
                inline-hint
                required
                :errors="fieldErrors(field)"
              >
                <OptionSelect
                  v-bind="control"
                  :model-value="field.state.value"
                  :options="localeOptions"
                  :disabled="formAction.mode.value === 'edit' || props.ctx.uploading.value"
                  search-mode="none"
                  @update:model-value="(v) => typeof v === 'string' && field.handleChange(v)"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="name">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('fields.name')"
                required
                :errors="fieldErrors(field)"
              >
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="t('fields.inputPlaceholder', { label: t('fields.name') })"
                  @update:model-value="(v) => field.handleChange(String(v))"
                  @blur="field.handleBlur"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="description">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('page.system.fileTemplate.form.description')"
                class="md:col-span-2"
              >
                <Textarea
                  v-bind="control"
                  :model-value="field.state.value"
                  rows="2"
                  :placeholder="t('page.system.fileTemplate.form.descriptionPlaceholder')"
                  @update:model-value="(v) => field.handleChange(String(v))"
                />
              </FormField>
            </template>
          </form.Field>
        </FormGrid>
      </FormSection>

      <FormSection :title="t('page.system.fileTemplate.section.file')">
        <Collapsible as-child>
          <FormGrid>
            <form.Field name="fileId">
              <template #default="{ field }">
                <FormField
                  :id="`${formId}-${field.name}`"
                  v-slot="{ control }"
                  class="md:col-span-2"
                  :label="t('page.system.fileTemplate.column.file')"
                  :hint="t('page.system.fileTemplate.dataset.fileHint')"
                  inline-hint
                  required
                  :errors="fieldErrors(field)"
                >
                  <div class="row-between min-h-control flex-wrap gap-tight rounded-md border bg-background p-tight text-sm">
                    <div class="row min-w-0 flex-1 gap-tight">
                      <Paperclip class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      <div v-if="values.fileName" class="col min-w-0">
                        <span class="truncate font-medium" :title="values.fileName">{{ values.fileName }}</span>
                        <span class="text-caption-muted">
                          {{ values.fileSize ? `${formatFileSize(Number(values.fileSize))} · ` : '' }}{{ t('page.system.fileTemplate.dataset.recognizedCount', { count: values.columns.length }) }}
                        </span>
                      </div>
                      <span v-else class="truncate text-muted-foreground">
                        {{ t('page.system.fileTemplate.form.noFile') }}
                      </span>
                    </div>
                    <div class="row shrink-0 gap-tight">
                      <Button
                        v-if="formAction.mode.value === 'edit' && formAction.row.value?.fileId === field.state.value && field.state.value"
                        type="button"
                        variant="outline"
                        size="sm"
                        @click="handleDownload"
                      >
                        <Download class="size-4" aria-hidden="true" />
                        {{ t('file.download') }}
                      </Button>
                      <LoadingButton
                        v-bind="control"
                        variant="outline"
                        size="sm"
                        :disabled="!values.business"
                        :loading="props.ctx.uploading.value"
                        @click="openFileDialog({ accept: '.xlsx,.csv' })"
                      >
                        <template #icon>
                          <Upload aria-hidden="true" />
                        </template>
                        {{ field.state.value ? t('page.system.fileTemplate.form.replaceFile') : t('page.system.fileTemplate.form.uploadFile') }}
                      </LoadingButton>
                    </div>
                  </div>
                </FormField>
              </template>
            </form.Field>

            <div
              v-if="unknownPlaceholders.length > 0"
              role="status"
              class="rounded-md border bg-muted p-tight text-caption-muted md:col-span-2"
            >
              {{ t('page.system.fileTemplate.dataset.unknownPlaceholders', { keys: unknownPlaceholders.join(', ') }) }}
            </div>

            <CollapsibleTrigger v-if="referenceFields.length > 0" as-child>
              <Button type="button" variant="outline" size="sm" class="group h-control w-full justify-between md:col-span-2">
                {{ t('page.system.fileTemplate.form.fieldsHint') }}
                <ChevronRight class="size-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-90 motion-reduce:transition-none" aria-hidden="true" />
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent v-if="referenceFields.length > 0" class="col min-w-0 gap-tight rounded-md border p-tight md:col-span-2">
              <p class="text-caption-muted">
                {{ t('page.system.fileTemplate.dataset.fieldsRefHint') }}
              </p>
              <dl class="col gap-tight">
                <div v-for="item in referenceFields" :key="item.path" class="grid min-w-0 grid-cols-[minmax(0,7rem)_minmax(0,1fr)] items-baseline gap-x-tight">
                  <dt class="text-sm wrap-anywhere">
                    {{ item.label }}
                  </dt>
                  <dd class="text-caption-muted">
                    <code class="wrap-anywhere select-all">{{ formatPlaceholderToken(item.path) }}</code>
                  </dd>
                </div>
              </dl>
            </CollapsibleContent>
          </FormGrid>
        </Collapsible>
      </FormSection>

      <FormSection
        :title="t('page.system.fileTemplate.section.datasetColumns')"
        :description="t('page.system.fileTemplate.dataset.columnsHint')"
      >
        <form.Field name="columns">
          <template #default="{ field }">
            <FormField :id="`${formId}-${field.name}`" :errors="fieldErrors(field)">
              <div v-if="values.columns.length > 0" class="overflow-hidden rounded-md border bg-background">
                <div class="grid grid-cols-[minmax(0,1fr)_5rem_5rem] items-center gap-x-tight border-b bg-muted px-base py-tight text-caption-muted font-medium">
                  <span>{{ t('page.system.fileTemplate.dataset.columnName') }}</span>
                  <span class="text-center">{{ t('page.system.fileTemplate.dataset.optionalColumn') }}</span>
                  <span class="text-center">{{ t('page.system.fileTemplate.dataset.defaultSelectedColumn') }}</span>
                </div>
                <div class="divide-y">
                  <div
                    v-for="(column, index) in values.columns"
                    :key="`${column.key}-${index}`"
                    class="grid grid-cols-[minmax(0,1fr)_5rem_5rem] items-center gap-x-tight px-base py-tight text-sm"
                  >
                    <div class="row min-w-0 gap-tight">
                      <span class="w-6 shrink-0 font-mono text-caption-muted">{{ column.letter || index + 1 }}</span>
                      <span class="truncate" :title="column.header">{{ column.header }}</span>
                      <span v-if="column.locked" class="shrink-0 text-caption-muted">
                        · {{ t('page.system.fileTemplate.dataset.formulaLocked') }}
                      </span>
                    </div>
                    <div class="row-center">
                      <LockKeyhole
                        v-if="column.locked"
                        class="size-4 text-muted-foreground"
                        :aria-label="t('page.system.fileTemplate.dataset.formulaLocked')"
                      />
                      <Switch
                        v-else
                        :model-value="column.optional"
                        :aria-label="t('page.system.fileTemplate.dataset.optionalSwitch', { name: column.header })"
                        @update:model-value="(v) => handleColumnOptionalChange(index, v)"
                      />
                    </div>
                    <div class="row-center">
                      <Checkbox
                        :model-value="column.defaultSelected"
                        :disabled="column.locked || !column.optional"
                        :aria-label="t('page.system.fileTemplate.dataset.defaultExportCheckbox', { name: column.header })"
                        @update:model-value="(v) => handleColumnDefaultChange(index, v === true)"
                      />
                    </div>
                  </div>
                </div>
              </div>
              <p v-else class="rounded-md border border-dashed p-base text-center text-description-muted">
                {{ t('page.system.fileTemplate.dataset.emptyColumns') }}
              </p>
            </FormField>
          </template>
        </form.Field>
      </FormSection>

      <FormSection :title="t('page.system.fileTemplate.section.timeRange')">
        <FormGrid>
          <form.Field v-if="currentTimeFields.length > 0" name="timeField">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('page.system.fileTemplate.dataset.timeField')"
                required
                :errors="fieldErrors(field)"
              >
                <OptionSelect
                  v-bind="control"
                  :model-value="field.state.value"
                  :options="timeFieldOptions"
                  search-mode="none"
                  :placeholder="t('fields.selectPlaceholder', { label: t('page.system.fileTemplate.dataset.timeField') })"
                  @update:model-value="(v) => field.handleChange(typeof v === 'string' ? v : '')"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="maxSpanDays">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('page.system.fileTemplate.dataset.maxSpanDays')"
                :class="currentTimeFields.length === 0 ? 'md:col-span-2' : ''"
                :errors="fieldErrors(field)"
              >
                <div class="row flex-wrap gap-tight">
                  <Button
                    v-for="preset in DATASET_SPAN_PRESETS"
                    :key="String(preset)"
                    type="button"
                    size="sm"
                    :variant="field.state.value === preset ? 'secondary' : 'outline'"
                    @click="field.handleChange(preset)"
                  >
                    {{ spanPresetLabel(preset) }}
                  </Button>
                  <TextInput
                    v-bind="control"
                    type="number"
                    min="1"
                    class="w-28"
                    :model-value="field.state.value ?? ''"
                    :placeholder="t('page.system.fileTemplate.dataset.customDaysPlaceholder')"
                    @update:model-value="(v) => field.handleChange(v === '' ? null : Number(v))"
                  />
                </div>
              </FormField>
            </template>
          </form.Field>
        </FormGrid>
      </FormSection>

      <FormSection :title="t('form.section.settings')">
        <FormGrid>
          <form.Field name="status">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('common.status')">
                <StatusSwitch v-bind="control" :model-value="field.state.value" @update:model-value="(v) => field.handleChange(v)" />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="sort">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('fields.sort')">
                <TextInput
                  v-bind="control"
                  type="number"
                  :model-value="field.state.value"
                  @update:model-value="(v) => field.handleChange(Number(v))"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="archiveFile">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('page.system.fileTemplate.form.archiveFile')"
                :hint="t('page.system.fileTemplate.form.archiveDatasetHint')"
                class="md:col-span-2"
              >
                <div class="row h-control">
                  <Switch v-bind="control" :model-value="field.state.value" @update:model-value="(v) => field.handleChange(v)" />
                </div>
              </FormField>
            </template>
          </form.Field>
        </FormGrid>
      </FormSection>
    </div>

    <template #footer-before>
      <LoadingButton
        variant="outline"
        size="sm"
        :disabled="props.ctx.uploading.value || !values.fileId"
        :loading="props.ctx.preview.loading.value"
        @click="handlePreview"
      >
        <template #icon>
          <Eye aria-hidden="true" />
        </template>
        {{ t('page.system.fileTemplate.previewSample') }}
      </LoadingButton>
    </template>
  </FormSheet>

  <FileTemplatePreviewSheet
    v-if="previewOpen"
    :preview="props.ctx.preview"
    :disabled="props.ctx.uploading.value || !values.fileId"
    @preview="handlePreview"
    @close="handleClosePreviewSheet"
  />
</template>
