<script setup lang="ts">
import type { FileFormat } from '@panova/framework/enums'
import type { FileTemplateImportPurposeResult } from '@panova/framework/service/api'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { UseFileTemplatePageReturn } from '../composables/useFileTemplatePage'
import type { ImportTemplateFormValues } from '../shared'
import { ChevronsUpDown, Download, Paperclip, Trash2, Upload, X } from '@lucide/vue'
import { formatAccept, hasAllowedExtension } from '@panova/framework/components/file-template'
import { FormField, FormGrid, FormSection, FormSheet, StatusSwitch } from '@panova/framework/components/form'
import { FILE_TEMPLATE_TYPE } from '@panova/framework/enums'
import { fieldErrors, focusFirstInvalidField, toDynamicSchema } from '@panova/framework/lib/form'
import { DEFAULT_HEAD_ROW_NUMBER } from '@panova/framework/lib/import-template'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { Button } from '@panova/ui/components/ui/button'
import { Switch } from '@panova/ui/components/ui/switch'
import { Textarea } from '@panova/ui/components/ui/textarea'
import { toast } from '@panova/ui/lib/toast'
import { BADGE_BASE_CLASS } from '@panova/ui/lib/tone'
import { formatFileSize } from '@panova/utils/file'
import { revalidateLogic, useForm } from '@tanstack/vue-form'
import { useFileDialog } from '@vueuse/core'
import { computed, shallowRef, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useImportTemplateFormSchema } from '../form/schema'
import {
  buildImportCreateParams,
  buildImportUpdateParams,
  clampImportMaxFiles,
  createDefaultImportForm,
  DEFAULT_IMPORT_MAX_ROWS,
  hasTabularImportFormat,
  MAX_HEAD_ROW_NUMBER,
  MAX_IMPORT_FILE_MB,
  pickImportTemplateForm,
} from '../shared'

// 导入模板编辑抽屉，设置用途、允许的格式和上传限制，可附样例文件
defineOptions({ name: 'FileTemplateImportSheet' })

const props = defineProps<Props>()

interface Props {
  /** 文件模板页状态 */
  ctx: UseFileTemplatePageReturn
}

const { t } = useI18n()

/** 新增与编辑流程 */
const formAction = props.ctx.form

/** 表单字段关联的稳定 ID */
const formId = useId()

/** 当前打开的是否为导入模板抽屉 */
const open = computed({
  get: () => formAction.open.value && props.ctx.activeTemplateType.value === FILE_TEMPLATE_TYPE.IMPORT,
  set: (value) => {
    if (!value) {
      formAction.handleCloseSheet()
    }
  },
})

/** 按新建或编辑模式初始化导入模板表单 */
function buildDefault(): ImportTemplateFormValues {
  if (formAction.mode.value === 'edit' && formAction.row.value) {
    return pickImportTemplateForm(formAction.row.value)
  }

  const business = props.ctx.importBusinessOptions.value.some(option => option.value === props.ctx.businessFilter.value)
    ? props.ctx.businessFilter.value
    : ''

  return createDefaultImportForm(business)
}

/** 将选中的导入用途单独传给校验规则，避免校验规则和表单值相互依赖 */
const schemaPurpose = shallowRef<Nullable<FileTemplateImportPurposeResult>>(null)

/** 导入模板表单 */
const form = useForm({
  onSubmitInvalid: () => { void focusFirstInvalidField(formId) },
  defaultValues: buildDefault(),
  canSubmitWhenInvalid: true,
  validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
  validators: {
    onDynamic: toDynamicSchema(useImportTemplateFormSchema(schemaPurpose)),
  },
  onSubmit: ({ value }) => {
    if (formAction.mode.value === 'edit' && formAction.row.value) {
      void formAction.handleSubmit({
        kind: 'edit',
        params: buildImportUpdateParams(formAction.row.value, value),
      })
      return
    }
    void formAction.handleSubmit({
      kind: 'create',
      params: buildImportCreateParams(value),
    })
  },
})

/** 当前表单值，用于更新导入用途、文件数上限和表格设置 */
const values = form.useStore(state => state.values)

/** 当前选中的导入用途元数据 */
const selectedPurpose = computed(() =>
  props.ctx.purposes.value.find(item => item.code === values.value.purpose) ?? null)

watch(selectedPurpose, (value) => {
  schemaPurpose.value = value
}, { immediate: true })

// 抽屉打开时重置表单并通知页面加载对应业务的导入用途
watch(open, (visible) => {
  if (visible) {
    form.reset(buildDefault())
  }
}, { flush: 'sync' })

watch([
  open,
  () => values.value.business,
], ([visible, business]) => {
  if (visible) {
    props.ctx.syncSheetContext(business, FILE_TEMPLATE_TYPE.IMPORT)
  }
}, { immediate: true })

/** 当前业务可选的导入用途 */
const purposeOptions = computed<SelectOption<string>[]>(() => props.ctx.purposes.value.map(item => ({
  value: item.code,
  label: item.label,
  hint: t(`page.system.fileTemplate.importScope.${item.scope}`),
  searchText: `${item.label} ${item.code}`,
})))

/** 优先列出该用途支持的格式，接口未返回时保留表单已选的格式 */
const formatOptions = computed<SelectOption<FileFormat>[]>(() => {
  const candidates = selectedPurpose.value?.supportedFormats ?? values.value.allowedFormats

  return candidates.map(format => ({
    value: format,
    label: format,
  }))
})

/** 是否允许将文件数设为不限 */
const purposeAllowsUnlimited = computed(() => selectedPurpose.value?.maxFiles == null)

/** 当前允许格式中是否包含 Excel 或 CSV 等表格文件 */
const tabularSelected = computed(() => hasTabularImportFormat(values.value.allowedFormats))

/** 样例文件选择器允许的文件格式 */
const sampleAccept = computed(() =>
  values.value.allowedFormats.length > 0
    ? formatAccept(values.value.allowedFormats)
    : undefined)

/** 抽屉标题 */
const title = computed(() => {
  if (formAction.mode.value === 'edit') {
    return t('page.system.fileTemplate.editImportTitle', {
      name: formAction.row.value?.displayName ?? '',
    })
  }
  return t('page.system.fileTemplate.createImport')
})

/**
 * 切换业务时清空原业务的导入用途和格式设置
 *
 * @param selected 选中的业务编码
 */
function handleBusinessChange(selected: unknown) {
  const next = typeof selected === 'string'
    ? selected
    : ''

  form.setFieldValue('business', next)
  form.setFieldValue('purpose', '')
  form.setFieldValue('allowedFormats', [])
  form.setFieldValue('unlimitedFiles', false)
  form.setFieldValue('maxFiles', 1)
}

/**
 * 切换用途时保留仍支持的格式，并按新用途调整文件数上限
 *
 * @param selected 选中的导入用途编码
 */
function handlePurposeChange(selected: unknown) {
  const code = typeof selected === 'string'
    ? selected
    : ''

  form.setFieldValue('purpose', code)

  const purpose = props.ctx.purposes.value.find(item => item.code === code) ?? null

  if (!purpose) {
    return
  }

  const supported = new Set(purpose.supportedFormats)

  const retained = values.value.allowedFormats.filter(format => supported.has(format))

  const nextFormats = retained.length > 0
    ? retained
    : purpose.supportedFormats.slice(0, 1)

  handleAllowedFormatsChange(nextFormats)

  if (purpose.maxFiles != null) {
    form.setFieldValue('unlimitedFiles', false)
    form.setFieldValue('maxFiles', clampImportMaxFiles(purpose, false, values.value.maxFiles) ?? 1)
  }
}

/**
 * 更新允许的格式，切换到表格格式时补上默认行数上限和表头行号
 *
 * @param next 选中的格式数组
 */
function handleAllowedFormatsChange(next: unknown) {
  const formats = Array.isArray(next)
    ? next.filter((item): item is FileFormat => typeof item === 'string')
    : []

  form.setFieldValue('allowedFormats', formats)

  if (hasTabularImportFormat(formats)) {
    if (values.value.maxRows == null) {
      form.setFieldValue('maxRows', DEFAULT_IMPORT_MAX_ROWS)
    }
    if (!Number.isInteger(values.value.headerRow) || values.value.headerRow < 1) {
      form.setFieldValue('headerRow', DEFAULT_HEAD_ROW_NUMBER)
    }
  }
}

/**
 * 从已选格式中移除一项
 *
 * @param target 要取消选中的格式
 */
function removeAllowedFormat(target: FileFormat) {
  handleAllowedFormatsChange(values.value.allowedFormats.filter(item => item !== target))
}

/**
 * 切换文件数限制，导入用途已设上限时不能选“不限”
 *
 * @param unlimited 是否勾选“不限”
 */
function handleUnlimitedToggle(unlimited: boolean) {
  if (!purposeAllowsUnlimited.value) {
    return
  }
  form.setFieldValue('unlimitedFiles', unlimited)
  if (!unlimited && values.value.maxFiles < 1) {
    form.setFieldValue('maxFiles', 1)
  }
}

/** 选择样例文件 */
const { open: openFileDialog, onChange: onFileSelected } = useFileDialog({ multiple: false, reset: true })

onFileSelected(async (selected) => {
  const file = selected?.[0]

  const stillOpen = formAction.captureOpen()

  if (!file) {
    return
  }
  if (values.value.allowedFormats.length > 0 && !hasAllowedExtension(file, values.value.allowedFormats)) {
    toast.error(t('page.system.fileTemplate.form.sampleFormatMismatch', {
      formats: values.value.allowedFormats.join(' / '),
    }))
    return
  }

  const saved = await props.ctx.uploadFile(file)

  if (saved && stillOpen()) {
    form.setFieldValue('fileId', saved.id)
    form.setFieldValue('fileName', saved.originalName)
    form.setFieldValue('fileSize', String(saved.sizeBytes ?? file.size))
  }
})

/** 移除已上传的样例文件 */
function clearSampleFile() {
  form.setFieldValue('fileId', '')
  form.setFieldValue('fileName', '')
  form.setFieldValue('fileSize', '')
}

/** 编辑时下载已保存的样例文件 */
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
                  :options="props.ctx.importBusinessOptions.value"
                  :disabled="formAction.mode.value === 'edit'"
                  search-mode="local"
                  :placeholder="t('fields.selectPlaceholder', { label: t('page.system.fileTemplate.column.business') })"
                  @update:model-value="handleBusinessChange"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="purpose">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('page.system.fileTemplate.form.purpose')"
                :hint="t('page.system.fileTemplate.form.purposeHint')"
                inline-hint
                required
                :errors="fieldErrors(field)"
              >
                <OptionSelect
                  v-bind="control"
                  :model-value="field.state.value"
                  :options="purposeOptions"
                  :disabled="!values.business"
                  :loading="props.ctx.purposesLoading.value"
                  search-mode="local"
                  :placeholder="t('fields.selectPlaceholder', { label: t('page.system.fileTemplate.form.purpose') })"
                  @update:model-value="handlePurposeChange"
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
                :hint="formAction.mode.value === 'create' ? t('page.system.fileTemplate.form.codeHint') : ''"
                inline-hint
                required
                :errors="fieldErrors(field)"
              >
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :disabled="formAction.mode.value === 'edit'"
                  :placeholder="t('fields.inputPlaceholder', { label: t('fields.code') })"
                  @update:model-value="(v) => field.handleChange(String(v))"
                  @blur="field.handleBlur"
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

      <FormSection :title="t('page.system.fileTemplate.section.rules')">
        <FormGrid>
          <form.Field name="allowedFormats">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('page.system.fileTemplate.form.allowedFormats')"
                :hint="t('page.system.fileTemplate.form.allowedFormatsHint')"
                inline-hint
                required
                class="md:col-span-2"
                :errors="fieldErrors(field)"
              >
                <OptionSelect
                  v-bind="control"
                  :model-value="field.state.value"
                  :options="formatOptions"
                  multiple
                  search-mode="none"
                  :disabled="formatOptions.length === 0"
                  :placeholder="t('fields.selectPlaceholder', { label: t('page.system.fileTemplate.form.allowedFormats') })"
                  @update:model-value="handleAllowedFormatsChange"
                >
                  <template #trigger="{ open: dropdownOpen, placeholder }">
                    <div
                      role="combobox"
                      tabindex="0"
                      :aria-expanded="dropdownOpen"
                      class="row-between min-h-control w-full min-w-0 cursor-pointer gap-tight rounded-md border bg-background p-tight text-sm shadow-xs transition-colors hover:bg-accent"
                    >
                      <div v-if="field.state.value.length > 0" class="row min-w-0 flex-1 flex-wrap gap-tight">
                        <span
                          v-for="format in field.state.value"
                          :key="format"
                          :class="[BADGE_BASE_CLASS]"
                          class="row-inline gap-tight bg-muted text-foreground"
                        >
                          {{ format }}
                          <X
                            class="size-3 cursor-pointer text-muted-foreground hover:text-foreground"
                            aria-hidden="true"
                            @click.stop="removeAllowedFormat(format)"
                          />
                        </span>
                      </div>
                      <span v-else class="truncate text-muted-foreground">{{ placeholder }}</span>
                      <ChevronsUpDown class="size-4 shrink-0 opacity-50" aria-hidden="true" />
                    </div>
                  </template>
                </OptionSelect>
              </FormField>
            </template>
          </form.Field>

          <form.Field name="maxFiles">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('page.system.fileTemplate.form.maxFiles')"
                :hint="selectedPurpose?.maxFiles != null
                  ? t('page.system.fileTemplate.form.maxFilesPurposeCap', { max: selectedPurpose.maxFiles })
                  : ''"
                inline-hint
                required
                :errors="fieldErrors(field)"
              >
                <div class="row gap-tight">
                  <TextInput
                    v-bind="control"
                    type="number"
                    min="1"
                    :max="selectedPurpose?.maxFiles ?? undefined"
                    class="flex-1"
                    :disabled="values.unlimitedFiles"
                    :model-value="values.unlimitedFiles ? '' : field.state.value"
                    :placeholder="values.unlimitedFiles ? t('page.system.fileTemplate.dataset.unlimited') : undefined"
                    @update:model-value="(v) => field.handleChange(Number(v))"
                  />
                  <div v-if="purposeAllowsUnlimited" class="row shrink-0 gap-tight">
                    <Switch
                      :model-value="values.unlimitedFiles"
                      :aria-label="t('page.system.fileTemplate.dataset.unlimited')"
                      @update:model-value="handleUnlimitedToggle"
                    />
                    <span class="text-description-muted whitespace-nowrap">
                      {{ t('page.system.fileTemplate.dataset.unlimited') }}
                    </span>
                  </div>
                </div>
              </FormField>
            </template>
          </form.Field>

          <form.Field name="maxFileMb">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('page.system.fileTemplate.form.maxFileMb')"
                :hint="t('page.system.fileTemplate.form.maxFileMbRange', { max: MAX_IMPORT_FILE_MB })"
                inline-hint
                required
                :errors="fieldErrors(field)"
              >
                <TextInput
                  v-bind="control"
                  type="number"
                  min="1"
                  :max="MAX_IMPORT_FILE_MB"
                  :model-value="field.state.value"
                  @update:model-value="(v) => field.handleChange(Number(v))"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field v-if="tabularSelected" name="maxRows">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('page.system.fileTemplate.form.maxRows')"
                required
                :errors="fieldErrors(field)"
              >
                <TextInput
                  v-bind="control"
                  type="number"
                  min="1"
                  :model-value="field.state.value ?? ''"
                  @update:model-value="(v) => field.handleChange(v === '' ? null : Number(v))"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field v-if="tabularSelected" name="headerRow">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('page.system.fileTemplate.form.headRowNumber')"
                :hint="t('page.system.fileTemplate.form.tabularOnlyHint')"
                inline-hint
                required
                :errors="fieldErrors(field)"
              >
                <TextInput
                  v-bind="control"
                  type="number"
                  min="1"
                  :max="MAX_HEAD_ROW_NUMBER"
                  :model-value="field.state.value"
                  @update:model-value="(v) => field.handleChange(Number(v))"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="fileId">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                class="md:col-span-2"
                :label="t('page.system.fileTemplate.form.sampleFile')"
                :hint="t('page.system.fileTemplate.form.sampleFileHint')"
                inline-hint
                :errors="fieldErrors(field)"
              >
                <div class="row-between min-h-control flex-wrap gap-tight rounded-md border bg-background p-tight text-sm">
                  <div class="row min-w-0 flex-1 gap-tight">
                    <Paperclip class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <div v-if="values.fileName" class="col min-w-0">
                      <span class="truncate font-medium" :title="values.fileName">{{ values.fileName }}</span>
                      <span class="text-caption-muted">
                        {{ values.fileSize ? `${formatFileSize(Number(values.fileSize))} · ` : '' }}{{ t('page.system.fileTemplate.form.sampleDownloadHint') }}
                      </span>
                    </div>
                    <span v-else class="truncate text-muted-foreground">
                      {{ t('page.system.fileTemplate.form.noSampleFile') }}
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
                      :loading="props.ctx.uploading.value"
                      @click="openFileDialog({ accept: sampleAccept })"
                    >
                      <template #icon>
                        <Upload aria-hidden="true" />
                      </template>
                      {{ field.state.value ? t('page.system.fileTemplate.form.replaceFile') : t('page.system.fileTemplate.form.uploadFile') }}
                    </LoadingButton>
                    <ActionIconButton
                      v-if="field.state.value"
                      :label="t('import.removeFile')"
                      :tight="false"
                      variant="destructive"
                      @click="clearSampleFile"
                    >
                      <Trash2 aria-hidden="true" />
                    </ActionIconButton>
                  </div>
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
                :hint="t('page.system.fileTemplate.form.archiveImportHint')"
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
  </FormSheet>
</template>
