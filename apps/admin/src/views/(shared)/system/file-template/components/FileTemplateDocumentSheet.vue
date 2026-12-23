<script setup lang="ts">
import type { FileFormat } from '@panova/framework/enums'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { UseFileTemplatePageReturn } from '../composables/useFileTemplatePage'
import type { DocumentTemplateFormValues } from '../shared'
import { ChevronRight, Download, Eye, Paperclip, Upload } from '@lucide/vue'
import { FormField, FormGrid, FormSection, FormSheet, StatusSwitch } from '@panova/framework/components/form'
import { FILE_FORMAT, FILE_TEMPLATE_TYPE } from '@panova/framework/enums'
import { fieldErrors, focusFirstInvalidField, toDynamicSchema } from '@panova/framework/lib/form'
import { SUPPORTED_LOCALES } from '@panova/framework/locales'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { SegmentedButtonGroup } from '@panova/ui/components/ui-ext/segmented-button-group'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { Button } from '@panova/ui/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@panova/ui/components/ui/collapsible'
import { Switch } from '@panova/ui/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@panova/ui/components/ui/tabs'
import { Textarea } from '@panova/ui/components/ui/textarea'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useViewport } from '@panova/utils/composables/useViewport'
import { joinDisplayParts } from '@panova/utils/display'
import { revalidateLogic, useForm } from '@tanstack/vue-form'
import { useFileDialog } from '@vueuse/core'
import { computed, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useDocumentTemplateFormSchema } from '../form/schema'
import {
  addableDocumentFormats,
  addableDocumentLocales,
  buildDocumentCreateParams,
  buildDocumentPreviewParams,
  buildDocumentUpdateParams,
  createDocumentForm,
  DOCUMENT_FORMATS,
  pdfSourceFormats,
  pickDocumentTemplateForm,
  preferredGroupRecord,
  TEMPLATE_BAND_MODES,
  TEMPLATE_BANDS,
  TEMPLATE_PAPERS,
} from '../shared'
import FileTemplateHtmlEditor from './FileTemplateHtmlEditor.vue'
import FileTemplatePreviewPanel from './FileTemplatePreviewPanel.vue'
import FileTemplatePreviewSheet from './FileTemplatePreviewSheet.vue'

// 单据模板编辑抽屉，按语言和格式维护模板，PDF 由同语言的源文件生成
defineOptions({ name: 'FileTemplateDocumentSheet' })

const props = defineProps<Props>()

interface Props {
  /** 文件模板页状态 */
  ctx: UseFileTemplatePageReturn
}

const { t, locale: uiLocale } = useI18n()

/** 正文样式输入框的间距示例 */
const CSS_EXAMPLE = 'p:has(+ table) { margin-bottom: 4px; }\nth, td { padding: 2px 6px; }'

/** 纸张规格下拉选项 */
const TEMPLATE_PAPER_OPTIONS: readonly SelectOption<string>[] = Object.freeze(
  TEMPLATE_PAPERS.map(value => ({ value, label: value })),
)

/** 已知字段的显示名称，其余字段显示路径 */
const FIELD_LABEL_KEYS: Readonly<Record<string, string>> = Object.freeze({
  'order.billNo': 'fields.billNo',
  'order.orgName': 'fields.organization',
  'order.deptName': 'fields.department',
  'order.billType': 'fields.billType',
  'order.status': 'common.status',
  'order.amount': 'fields.amount',
  'order.remark': 'fields.remark',
  'custom.packingNote': 'page.system.fileTemplate.customField.packingNote',
  'brand.companyName': 'page.system.fileTemplate.brand.companyName',
  'brand.footer': 'page.system.fileTemplate.brand.footer',
})

/** 新增与编辑流程 */
const formAction = props.ctx.form

/** 单据模板表单校验规则 */
const schema = useDocumentTemplateFormSchema()

/** 页眉和页脚共用的模式选项 */
const bandModes = computed(() => TEMPLATE_BAND_MODES.map(value => ({
  value,
  label: t(`page.system.fileTemplate.band.${value}`),
})))

/** 表单字段关联的稳定 ID */
const formId = useId()

/** 当前选中的编辑页签 */
const activeTab = ref('basic')

/** 窄屏时预览放在独立抽屉 */
const { state: mobilePreviewOpen, setTrue: showMobilePreview, setFalse: hideMobilePreview } = useBoolean()

/** 宽度不足以并排显示表单和预览时，改用预览抽屉 */
const { isMobile } = useViewport()

/** 当前打开的是否为单据模板抽屉 */
const open = computed({
  get: () => formAction.open.value && props.ctx.activeTemplateType.value === FILE_TEMPLATE_TYPE.DOCUMENT,
  set: (value) => {
    if (!value) {
      formAction.handleCloseSheet()
    }
  },
})

/** 只有新建模板组时才能选择业务、填写编码 */
const creatingGroup = computed(() => formAction.mode.value === 'create' && !props.ctx.activeGroup.value)

/** 按新建或编辑模式初始化单据模板表单 */
function buildDefault(): DocumentTemplateFormValues {
  if (formAction.mode.value === 'edit' && formAction.row.value) {
    return pickDocumentTemplateForm(formAction.row.value)
  }

  const business = props.ctx.documentBusinessOptions.value.some(option => option.value === props.ctx.businessFilter.value)
    ? props.ctx.businessFilter.value
    : ''

  return createDocumentForm(props.ctx.activeGroup.value, business, uiLocale.value)
}

/**
 * 先切换到首个校验失败的字段所在的页签，再聚焦该字段
 * @param control 首个校验失败控件
 */
function switchToInvalidTab(control: HTMLElement) {
  const tab = control.closest<HTMLElement>('[data-template-tab]')?.dataset.templateTab

  if (tab) {
    activeTab.value = tab
  }
}

/** 单据模板提交表单 */
const form = useForm({
  onSubmitInvalid: () => {
    void focusFirstInvalidField(formId, { beforeFocus: switchToInvalidTab })
  },
  defaultValues: buildDefault(),
  canSubmitWhenInvalid: true,
  validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
  validators: {
    onDynamic: toDynamicSchema(schema),
  },
  onSubmit: ({ value }) => {
    if (formAction.mode.value === 'edit' && formAction.row.value) {
      void formAction.handleSubmit({
        kind: 'edit',
        params: buildDocumentUpdateParams(formAction.row.value, value),
      })
      return
    }
    void formAction.handleSubmit({
      kind: 'create',
      params: buildDocumentCreateParams(value),
    })
  },
})

/** 当前表单值 */
const values = form.useStore(state => state.values)

watch(open, (visible) => {
  if (visible) {
    form.reset(buildDefault())
    activeTab.value = formAction.mode.value === 'edit'
      ? 'content'
      : 'basic'
  }
  else if (props.ctx.activeTemplateType.value === FILE_TEMPLATE_TYPE.DOCUMENT || !formAction.open.value) {
    props.ctx.preview.close()
    hideMobilePreview()
  }
}, { flush: 'sync' })

watch(isMobile, (mobile) => {
  if (!mobile) {
    hideMobilePreview()
  }
})

watch([
  open,
  () => values.value.business,
], ([visible, business]) => {
  if (visible) {
    props.ctx.syncSheetContext(business, FILE_TEMPLATE_TYPE.DOCUMENT)
  }
}, { immediate: true })

/** 当前选中的格式 */
const format = computed(() => values.value.fileFormat)

watch([
  () => values.value.locale,
  format,
], () => {
  props.ctx.preview.close()
  hideMobilePreview()
})

/** Excel 与 Word 需要上传模板文件 */
const uploaded = computed(() => format.value === FILE_FORMAT.XLSX || format.value === FILE_FORMAT.DOCX)

/** 抽屉标题 */
const title = computed(() => {
  if (creatingGroup.value) {
    return t('page.system.fileTemplate.createDocument')
  }
  if (formAction.mode.value === 'create') {
    const groupName = props.ctx.activeGroup.value
      ? (preferredGroupRecord(props.ctx.activeGroup.value, uiLocale.value)?.displayName ?? '')
      : ''

    return t('page.system.fileTemplate.addVariantTitle', { name: groupName })
  }

  return joinDisplayParts([
    t('file.template.type.DOCUMENT'),
    formAction.row.value?.displayName ?? '',
    props.ctx.localeLabel(values.value.locale),
    t(`file.template.format.${format.value}`),
  ])
})

/** 编辑时保留原语言，新增时只列出仍可添加格式的语言 */
const localeOptions = computed<SelectOption<string>[]>(() => {
  const candidates = formAction.mode.value === 'edit'
    ? [values.value.locale]
    : props.ctx.activeGroup.value
      ? addableDocumentLocales(props.ctx.activeGroup.value)
      : [...SUPPORTED_LOCALES]

  return candidates.map(code => ({
    value: code,
    label: props.ctx.localeLabel(code),
  }))
})

/** 当前语言下尚未添加的文件格式 */
const formatOptions = computed<SelectOption<FileFormat>[]>(() => {
  const formats = formAction.mode.value === 'edit'
    ? DOCUMENT_FORMATS.filter(item => item === format.value)
    : creatingGroup.value
      ? DOCUMENT_FORMATS.filter(item => item !== FILE_FORMAT.PDF)
      : addableDocumentFormats(props.ctx.activeGroup.value, values.value.locale)

  return formats.map(item => ({
    value: item,
    label: t(`file.template.format.${item}`),
  }))
})

/** PDF 只能从同编码、同语言的已有格式转换 */
const sourceOptions = computed(() => pdfSourceFormats(props.ctx.activeGroup.value, values.value.locale)
  .map(item => ({
    value: item,
    label: t(`file.template.format.${item}`),
  })))

/**
 * 字段路径的显示名称
 *
 * @param path 字段路径
 * @returns 本地化字段名
 */
function fieldLabel(path: string) {
  const declared = props.ctx.exportFields.value?.labels?.[path]

  if (declared) {
    return declared
  }

  const key = FIELD_LABEL_KEYS[path]

  return key
    ? t(key)
    : path
}

/** 可插入或引用的字段：业务字段、自定义字段和工作区品牌 */
const fields = computed<SelectOption<string>[]>(() => [
  ...Object.keys(props.ctx.exportFields.value?.variables ?? {}),
  ...(props.ctx.exportFields.value?.customFields ?? []).map(key => `custom.${key}`),
  'brand.companyName',
  'brand.footer',
].map((value) => {
  const label = fieldLabel(value)

  return {
    value,
    label,
    hint: label === value
      ? undefined
      : value,
    searchText: `${label} ${value}`,
  }
}))

/**
 * Excel 和 Word 模板中的字段占位符格式
 *
 * @param path 字段路径
 * @returns 占位符文本
 */
function fileFieldReference(path: string) {
  if (format.value === FILE_FORMAT.DOCX) {
    return path
  }
  return `{${path}}`
}

/** 业务声明的可重复字段集合 */
const repeats = computed(() => Object.entries(props.ctx.exportFields.value?.variables ?? {})
  .filter(([, type]) => type === 'java.util.List')
  .map(([path]) => path))

/** 业务声明的自定义字段，在非 PDF 格式下填写默认值 */
const customFieldKeys = computed(() => format.value !== FILE_FORMAT.PDF
  ? (props.ctx.exportFields.value?.customFields ?? [])
  : [])

/**
 * 切换语言后更新可选格式，并沿用该语言已有的模板名称
 *
 * @param selected 选中的语言编码
 */
function handleLocaleChange(selected: unknown) {
  const nextLocale = typeof selected === 'string'
    ? selected
    : ''

  if (!nextLocale || formAction.mode.value === 'edit') {
    return
  }

  form.setFieldValue('locale', nextLocale)

  const sameLocaleRecord = props.ctx.activeGroup.value?.records.find(record => record.locale === nextLocale)

  if (sameLocaleRecord) {
    form.setFieldValue('name', sameLocaleRecord.name)
    form.setFieldValue('description', sameLocaleRecord.description ?? '')
  }

  const available = creatingGroup.value
    ? DOCUMENT_FORMATS.filter(item => item !== FILE_FORMAT.PDF)
    : addableDocumentFormats(props.ctx.activeGroup.value, nextLocale)

  if (!available.includes(values.value.fileFormat)) {
    handleFormatChange(available[0] ?? FILE_FORMAT.XLSX)
  }
  else if (values.value.fileFormat === FILE_FORMAT.PDF) {
    form.setFieldValue('source', pdfSourceFormats(props.ctx.activeGroup.value, nextLocale)[0] ?? '')
  }
}

/**
 * 切换格式后清除已上传的旧格式文件，并同步 PDF 默认源格式
 *
 * @param selected 选中的格式
 */
function handleFormatChange(selected: unknown) {
  const value = DOCUMENT_FORMATS.find(option => option === selected)

  if (!value) {
    return
  }
  form.setFieldValue('fileFormat', value)
  form.setFieldValue('fileId', '')
  form.setFieldValue('fileName', '')
  form.setFieldValue('source', value === FILE_FORMAT.PDF
    ? (pdfSourceFormats(props.ctx.activeGroup.value, values.value.locale)[0] ?? '')
    : '')
}

/**
 * 填写自定义字段的默认值
 *
 * @param key 字段键
 * @param text 默认值
 */
function setCustomField(key: string, text: string) {
  form.setFieldValue('customFields', { ...values.value.customFields, [key]: text })
}

/** 选择模板文件，一次只能选一个 */
const { open: openFileDialog, onChange: onFileSelected } = useFileDialog({ multiple: false, reset: true })

/** 文件选择框按格式过滤 */
const accept = computed(() => {
  if (format.value === FILE_FORMAT.XLSX) {
    return '.xlsx'
  }
  return format.value === FILE_FORMAT.DOCX
    ? '.docx'
    : undefined
})

onFileSelected(async (selected) => {
  const file = selected?.[0]

  const stillOpen = formAction.captureOpen()

  if (!file) {
    return
  }

  const saved = await props.ctx.uploadFile(file)

  if (saved && stillOpen()) {
    form.setFieldValue('fileName', saved.originalName)
    form.setFieldValue('fileId', saved.id)
    void form.validateField('fileId', 'change')
  }
})

/** 用示例数据预览编辑中的单据模板，不保存 */
function handlePreview() {
  const name = `${values.value.code || 'template'}.${format.value.toLowerCase()}`

  const params = buildDocumentPreviewParams(values.value)

  if (isMobile.value) {
    showMobilePreview()
  }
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

/** 关闭窄屏预览并取消尚未完成的请求 */
function handleClosePreviewSheet() {
  hideMobilePreview()
  props.ctx.preview.close()
}

/** 编辑时下载已保存的模板文件 */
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
    width="full"
    :ok-disabled="props.ctx.uploading.value"
    content-class="overflow-hidden p-0"
    @submit="form.handleSubmit()"
  >
    <Tabs
      v-model="activeTab"
      class="grid h-full min-h-0 min-w-0 grid-rows-[auto_minmax(0,1fr)]"
      :class="!isMobile ? 'grid-cols-[clamp(21rem,36%,30rem)_minmax(0,1fr)]' : 'grid-cols-1'"
    >
      <header class="row min-w-0 gap-tight border-b px-base py-tight">
        <div class="scrollbar-none min-w-0 flex-1 overflow-x-auto">
          <TabsList class="tabs-list-compact w-max" :aria-label="t('page.system.fileTemplate.tabs.label')">
            <TabsTrigger value="basic" class="tabs-trigger-compact">
              {{ t('form.section.basic') }}
            </TabsTrigger>
            <TabsTrigger value="content" class="tabs-trigger-compact">
              {{ t('page.system.fileTemplate.tabs.content') }}
            </TabsTrigger>
            <TabsTrigger v-if="format === FILE_FORMAT.HTML" value="bands" class="tabs-trigger-compact">
              {{ t('page.system.fileTemplate.tabs.bands') }}
            </TabsTrigger>
            <TabsTrigger v-if="format === FILE_FORMAT.HTML" value="page" class="tabs-trigger-compact">
              {{ t('page.system.fileTemplate.tabs.page') }}
            </TabsTrigger>
          </TabsList>
        </div>
        <LoadingButton
          v-if="!isMobile"
          variant="outline"
          size="sm"
          class="shrink-0"
          :loading="props.ctx.preview.loading.value"
          :disabled="props.ctx.uploading.value"
          @click="handlePreview"
        >
          <template #icon>
            <Eye aria-hidden="true" />
          </template>
          {{ t(props.ctx.preview.file.value || props.ctx.preview.error.value ? 'page.system.fileTemplate.previewRefresh' : 'page.system.fileTemplate.previewSample') }}
        </LoadingButton>
      </header>

      <div class="scroll-y-fill px-base pt-tight pb-base">
        <TabsContent value="basic" force-mount class="mt-0 data-[state=inactive]:hidden">
          <div data-template-tab="basic" class="col gap-loose">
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
                        :options="props.ctx.documentBusinessOptions.value"
                        :disabled="!creatingGroup"
                        search-mode="local"
                        :placeholder="t('fields.selectPlaceholder', { label: t('page.system.fileTemplate.column.business') })"
                        @update:model-value="(v) => field.handleChange(typeof v === 'string' ? v : '')"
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
                        @update:model-value="handleLocaleChange"
                      />
                    </FormField>
                  </template>
                </form.Field>

                <form.Field name="fileFormat">
                  <template #default="{ field }">
                    <FormField
                      :id="`${formId}-${field.name}`"
                      v-slot="{ control }"
                      :label="t('page.system.fileTemplate.form.format')"
                      :hint="formAction.mode.value === 'create' && props.ctx.activeGroup.value ? t('page.system.fileTemplate.form.docFormatHint') : ''"
                      inline-hint
                      required
                      :errors="fieldErrors(field)"
                    >
                      <OptionSelect
                        v-bind="control"
                        :model-value="field.state.value"
                        :options="formatOptions"
                        :disabled="formAction.mode.value === 'edit' || props.ctx.uploading.value"
                        search-mode="none"
                        @update:model-value="handleFormatChange"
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

            <FormSection :title="t('form.section.settings')">
              <FormGrid>
                <form.Field name="status">
                  <template #default="{ field }">
                    <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('common.status')">
                      <StatusSwitch v-bind="control" :model-value="field.state.value" @update:model-value="(v) => field.handleChange(v)" />
                    </FormField>
                  </template>
                </form.Field>

                <form.Field name="archiveFile">
                  <template #default="{ field }">
                    <FormField
                      :id="`${formId}-${field.name}`"
                      v-slot="{ control }"
                      :label="t('page.system.fileTemplate.form.archiveFile')"
                      :hint="t('page.system.fileTemplate.form.archiveDocumentHint')"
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
        </TabsContent>

        <TabsContent value="content" force-mount class="mt-0 data-[state=inactive]:hidden">
          <div data-template-tab="content" class="col gap-loose">
            <FormSection v-if="uploaded" :title="t('page.system.fileTemplate.section.file')">
              <Collapsible as-child>
                <FormGrid>
                  <form.Field name="fileId">
                    <template #default="{ field }">
                      <FormField
                        :id="`${formId}-${field.name}`"
                        v-slot="{ control }"
                        class="md:col-span-2"
                        :label="t('page.system.fileTemplate.column.file')"
                        required
                        :errors="fieldErrors(field)"
                      >
                        <div class="row flex-wrap gap-tight">
                          <div class="row h-control min-w-0 basis-full gap-tight rounded-md border px-tight text-sm sm:flex-1">
                            <Paperclip class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                            <span v-if="values.fileName" class="truncate" :title="values.fileName">{{ values.fileName }}</span>
                            <span v-else class="truncate text-muted-foreground">{{ t('page.system.fileTemplate.form.noFile') }}</span>
                          </div>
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
                            :aria-label="t(field.state.value ? 'page.system.fileTemplate.form.replaceFile' : 'page.system.fileTemplate.form.uploadFile')"
                            :loading="props.ctx.uploading.value"
                            @click="openFileDialog({ accept })"
                          >
                            <template #icon>
                              <Upload aria-hidden="true" />
                            </template>
                            {{ field.state.value ? t('page.system.fileTemplate.form.replaceFile') : t('page.system.fileTemplate.form.uploadFile') }}
                          </LoadingButton>
                        </div>
                      </FormField>
                    </template>
                  </form.Field>
                  <CollapsibleTrigger v-if="fields.length" as-child>
                    <Button type="button" variant="outline" size="sm" class="group h-control w-full justify-between md:col-span-2">
                      {{ t('page.system.fileTemplate.form.fieldsHint') }}
                      <ChevronRight class="size-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-90 motion-reduce:transition-none" aria-hidden="true" />
                    </Button>
                  </CollapsibleTrigger>
                  <CollapsibleContent v-if="fields.length" class="col min-w-0 gap-tight rounded-md border p-tight md:col-span-2">
                    <div class="text-caption-muted">
                      <p>
                        {{ format === FILE_FORMAT.XLSX ? t('page.system.fileTemplate.form.excelFieldsHint') : t('page.system.fileTemplate.form.wordFieldsHint') }}
                      </p>
                    </div>
                    <dl class="col gap-tight">
                      <div v-for="item in fields" :key="item.value" class="grid min-w-0 grid-cols-[minmax(0,6rem)_minmax(0,1fr)] items-baseline gap-x-tight">
                        <dt class="text-sm wrap-anywhere">
                          {{ item.label }}
                        </dt>
                        <dd class="text-caption-muted">
                          <code class="wrap-anywhere select-all">{{ fileFieldReference(item.value) }}</code>
                        </dd>
                      </div>
                    </dl>
                  </CollapsibleContent>
                </FormGrid>
              </Collapsible>
            </FormSection>

            <FormSection v-if="format === FILE_FORMAT.HTML" :title="t('page.system.fileTemplate.section.body')">
              <form.Field name="html">
                <template #default="{ field }">
                  <FileTemplateHtmlEditor
                    :id="`${formId}-${field.name}`"
                    :model-value="field.state.value"
                    :errors="fieldErrors(field)"
                    :fields="fields"
                    :repeats="repeats"
                    @update:model-value="value => field.handleChange(value)"
                    @blur="field.handleBlur"
                  />
                </template>
              </form.Field>
              <form.Field name="customCss">
                <template #default="{ field }">
                  <FormField
                    :id="`${formId}-${field.name}`"
                    v-slot="{ control }"
                    :label="t('page.system.fileTemplate.editor.css')"
                    :hint="t('page.system.fileTemplate.editor.cssHint')"
                    :errors="fieldErrors(field)"
                    inline-hint
                  >
                    <Textarea
                      v-bind="control"
                      :model-value="field.state.value"
                      :spellcheck="false"
                      class="min-h-20 font-mono"
                      :placeholder="CSS_EXAMPLE"
                      @update:model-value="value => field.handleChange(String(value))"
                      @blur="field.handleBlur"
                    />
                  </FormField>
                </template>
              </form.Field>
            </FormSection>

            <FormSection v-if="format === FILE_FORMAT.PDF" :title="t('page.system.fileTemplate.section.pdf')">
              <FormGrid>
                <form.Field name="source">
                  <template #default="{ field }">
                    <FormField
                      :id="`${formId}-${field.name}`"
                      v-slot="{ control }"
                      :label="t('page.system.fileTemplate.form.source')"
                      required
                      :errors="fieldErrors(field)"
                    >
                      <OptionSelect
                        v-bind="control"
                        :model-value="field.state.value"
                        :options="sourceOptions"
                        search-mode="none"
                        @update:model-value="(v) => field.handleChange(sourceOptions.find(option => option.value === v)?.value ?? '')"
                      />
                    </FormField>
                  </template>
                </form.Field>
              </FormGrid>
            </FormSection>

            <FormSection
              v-if="customFieldKeys.length"
              :title="t('page.system.fileTemplate.section.customFields')"
              :description="t('page.system.fileTemplate.form.customDefaultsHint')"
            >
              <FormGrid>
                <FormField
                  v-for="key in customFieldKeys"
                  :key="key"
                  v-slot="{ control }"
                  class="md:col-span-2"
                  :label="fieldLabel(`custom.${key}`)"
                >
                  <TextInput
                    v-bind="control"
                    :model-value="values.customFields[key] ?? ''"
                    @update:model-value="(v) => setCustomField(key, String(v))"
                  />
                </FormField>
              </FormGrid>
            </FormSection>
          </div>
        </TabsContent>

        <TabsContent v-if="format === FILE_FORMAT.HTML" value="bands" force-mount class="mt-0 data-[state=inactive]:hidden">
          <div data-template-tab="bands" class="col gap-loose">
            <FormSection v-for="band in TEMPLATE_BANDS" :key="band" :title="t(`page.system.fileTemplate.band.${band}`)">
              <FormField v-slot="{ control }" layout="horizontal" :label="t('page.system.fileTemplate.band.mode')">
                <SegmentedButtonGroup
                  v-bind="control"
                  class="ml-auto w-fit max-w-full overflow-x-auto"
                  role="group"
                  :model-value="values[band].mode"
                  :options="bandModes"
                  @update:model-value="mode => form.setFieldValue(band, { ...values[band], mode })"
                />
              </FormField>
              <form.Field v-if="values[band].mode === 'custom'" :name="`${band}.html`">
                <template #default="{ field }">
                  <FileTemplateHtmlEditor
                    :id="`${formId}-${field.name}`"
                    :label="t(`page.system.fileTemplate.band.${band}Source`)"
                    :model-value="field.state.value"
                    :errors="fieldErrors(field)"
                    :fields="fields"
                    :repeats="repeats"
                    @update:model-value="value => field.handleChange(value)"
                    @blur="field.handleBlur"
                  />
                </template>
              </form.Field>
            </FormSection>
          </div>
        </TabsContent>

        <TabsContent v-if="format === FILE_FORMAT.HTML" value="page" force-mount class="mt-0 data-[state=inactive]:hidden">
          <div data-template-tab="page">
            <FormSection :title="t('page.system.fileTemplate.tabs.page')">
              <FormGrid>
                <FormField v-slot="{ control }" :label="t('page.system.fileTemplate.page.paper')">
                  <OptionSelect
                    v-bind="control"
                    :model-value="values.paper"
                    :options="TEMPLATE_PAPER_OPTIONS"
                    search-mode="none"
                    @update:model-value="(v) => typeof v === 'string' && form.setFieldValue('paper', v)"
                  />
                </FormField>
                <FormField v-slot="{ control }" :label="t('page.system.fileTemplate.page.landscape')">
                  <Switch v-bind="control" :model-value="values.landscape" @update:model-value="(v) => form.setFieldValue('landscape', v)" />
                </FormField>
                <FormField v-slot="{ control }" :label="t('page.system.fileTemplate.page.marginTop')">
                  <TextInput
                    v-bind="control"
                    type="number"
                    min="0"
                    max="70"
                    :model-value="values.marginTop"
                    @update:model-value="(v) => form.setFieldValue('marginTop', Number(v))"
                  />
                </FormField>
                <FormField v-slot="{ control }" :label="t('page.system.fileTemplate.page.marginBottom')">
                  <TextInput
                    v-bind="control"
                    type="number"
                    min="0"
                    max="70"
                    :model-value="values.marginBottom"
                    @update:model-value="(v) => form.setFieldValue('marginBottom', Number(v))"
                  />
                </FormField>
              </FormGrid>
            </FormSection>
          </div>
        </TabsContent>
      </div>

      <aside v-if="!isMobile" class="col-start-2 row-span-2 row-start-1 col min-h-0 min-w-0 border-l">
        <FileTemplatePreviewPanel :preview="props.ctx.preview" class="px-tight pt-0 pb-tight" />
      </aside>
    </Tabs>

    <template v-if="isMobile" #footer-before>
      <LoadingButton
        variant="outline"
        size="sm"
        :loading="props.ctx.preview.loading.value"
        :disabled="props.ctx.uploading.value"
        @click="handlePreview"
      >
        <template #icon>
          <Eye aria-hidden="true" />
        </template>
        {{ t(props.ctx.preview.file.value || props.ctx.preview.error.value ? 'page.system.fileTemplate.previewRefresh' : 'page.system.fileTemplate.previewSample') }}
      </LoadingButton>
    </template>
  </FormSheet>

  <FileTemplatePreviewSheet
    v-if="mobilePreviewOpen && isMobile"
    :preview="props.ctx.preview"
    :disabled="props.ctx.uploading.value"
    @preview="handlePreview"
    @close="handleClosePreviewSheet"
  />
</template>
