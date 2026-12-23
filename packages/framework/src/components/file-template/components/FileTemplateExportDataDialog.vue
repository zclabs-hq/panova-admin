<script setup lang="ts">
import type { FileFormat } from '@panova/framework/enums'
import type { LocalDateRange, LocalDateRangePreset } from '@panova/framework/lib/dayjs'
import type {
  ExportDataCommandParams,
  ExportDatasetColumnResult,
  FileTemplateAvailableResult,
  FileTemplateAvailableVariantFormatResult,
  FilterGroup,
} from '@panova/framework/service/api'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { ExportFilterCondition, FileTemplateExportDatasetSubmit } from '../types'
import { Check, ChevronDown, ChevronUp, GripVertical, Lock, Plus, RotateCw } from '@lucide/vue'
import { LoadingState } from '@panova/framework/components/feedback'
import {
  FormDateRangePicker,
  FormDialog,
  FormField,
  FormGrid,
  LabeledCheckbox,
} from '@panova/framework/components/form'
import {
  FILE_TEMPLATE_TYPE,
  FILTER_EXPRESSION_LOGIC,
  FILTER_EXPRESSION_NODE_TYPE,
} from '@panova/framework/enums'
import {
  countLocalDateRangeDays,
  createPresetLocalDateRange,
  createRecentLocalDateRange,
  LOCAL_DATE_RANGE_QUARTER_PRESETS,
} from '@panova/framework/lib/dayjs'
import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from '@panova/framework/locales'
import { useAppStore } from '@panova/framework/stores/app'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { VueDraggable } from '@panova/ui/components/ui-ext/draggable'
import { NoticeBar } from '@panova/ui/components/ui-ext/notice-bar'
import { PlainButton } from '@panova/ui/components/ui-ext/plain-button'
import { SegmentedButtonGroup } from '@panova/ui/components/ui-ext/segmented-button-group'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { Button } from '@panova/ui/components/ui/button'
import { Checkbox } from '@panova/ui/components/ui/checkbox'
import { cn } from '@panova/ui/lib/cn'
import { computed, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useExportTask } from '../composables/useExportTask'
import {
  buildExportLocaleOptions,
  findTemplateVariant,
  pickDefaultExportLocale,
  pickTemplateDisplayVariant,
  sortExportFormats,
  sortExportLocales,
  useExportTemplates,
} from '../composables/useExportTemplates'

// 选择数据模板、导出语言和筛选条件，并按需要勾选和排列导出列
defineOptions({ name: 'FileTemplateExportDataDialog' })

const props = defineProps<{
  /** 业务模块，例如 sales */
  businessModule: string
  /** 模块内的业务类型，例如 order */
  businessType: string
  /** 当前业务单据名称，用于弹框标题 */
  businessName?: string
  /** 列表中已生效的筛选条件，用户可逐项选择是否用于本次导出 */
  filterConditions?: readonly ExportFilterCondition[]
  /** 提交数据导出任务回调 */
  submit: FileTemplateExportDatasetSubmit
}>()

/** 弹框开关 */
const open = defineModel<boolean>('open', { required: true })

/** 按模板编码和文件格式区分的数据模板选项 */
interface DatasetChoice {
  /** 选项的唯一标识 */
  id: string
  /** 所属数据模板记录 */
  template: FileTemplateAvailableResult
  /** 所选模板输出格式 */
  fileFormat: FileFormat
  /** 下拉展示标题 */
  label: string
  /** 下拉右侧格式提示 */
  hint: string
}

/** 导出列清单中的一行状态 */
interface DatasetColumnRow extends ExportDatasetColumnResult {
  /** 当前是否勾选导出 */
  selected: boolean
}

/** 默认导出最近 30 天的数据，模板限制更短时按模板上限取值 */
const DEFAULT_TIME_SPAN_DAYS = 30

/** 全部可选日期快捷项 */
const ALL_DATE_PRESETS: readonly LocalDateRangePreset[] = Object.freeze([
  'today',
  'yesterday',
  'thisWeek',
  'lastWeek',
  'last7Days',
  'last14Days',
  'last30Days',
  'last90Days',
  'thisMonth',
  'lastMonth',
  'thisQuarter',
  'lastQuarter',
  'thisYear',
  'lastYear',
  ...LOCAL_DATE_RANGE_QUARTER_PRESETS,
])

const { t } = useI18n()

/** 应用状态与界面语言 */
const appStore = useAppStore()

/** 当前业务的数据模板列表 */
const templates = useExportTemplates(
  () => ({ businessModule: props.businessModule, businessType: props.businessType }),
  FILE_TEMPLATE_TYPE.DATASET,
)

/** 数据导出任务的提交状态和操作 */
const exportTask = useExportTask(() => {
  open.value = false
})

/** 当前选中的模板及格式组合键 */
const selectedChoiceId = shallowRef('')

/** 当前选中的导出语言 */
const exportLocale = shallowRef<string>(DEFAULT_LOCALE)

/** 当前选中的时间范围 */
const timeRange = shallowRef<LocalDateRange | undefined>(undefined)

/** 是否应用列表筛选 */
const applyListFilter = shallowRef(false)

/** 本次导出要沿用的列表筛选条件 ID */
const selectedFilterIds = ref<string[]>([])

/** 可勾选并拖拽重排的导出列清单 */
const columnEntries = ref<DatasetColumnRow[]>([])

/** 模板列表加载失败标记 */
const loadFailed = shallowRef(false)

/** 加载当前业务可用的数据模板，失败时显示重试提示 */
async function loadTemplates() {
  loadFailed.value = false

  const rows = await templates.load()

  if (!rows && open.value) {
    loadFailed.value = true
  }
}

/** 弹框标题 */
const dialogTitle = computed(() =>
  props.businessName
    ? t('export.datasetTitleWithName', { name: props.businessName })
    : t('export.datasetTitle'),
)

/** 传入的列表筛选条件清单 */
const filterConditionList = computed(() => props.filterConditions ?? [])

/**
 * 收集模板在各语言版本下所有可用的文件格式，按展示顺序排列
 *
 * @param template 数据模板记录
 * @returns 去重并排序后的文件格式列表
 */
function collectTemplateFormats(template: FileTemplateAvailableResult): FileFormat[] {
  const formats: FileFormat[] = []

  for (const variant of template.variants ?? []) {
    for (const entry of variant.formats) {
      formats.push(entry.fileFormat)
    }
  }
  return sortExportFormats(formats)
}

/** 将模板按编码和格式展开为下拉可选项 */
const datasetChoices = computed<DatasetChoice[]>(() => {
  const choices: DatasetChoice[] = []

  for (const template of templates.options.value) {
    const displayVariant = pickTemplateDisplayVariant(template, appStore.locale)

    const displayName = displayVariant?.name ?? template.name

    const formats = collectTemplateFormats(template)

    const multipleFormats = formats.length > 1

    for (const fileFormat of formats) {
      choices.push({
        id: `${template.code}::${fileFormat}`,
        template,
        fileFormat,
        label: multipleFormats
          ? `${displayName} (${fileFormat})`
          : displayName,
        hint: fileFormat,
      })
    }
  }
  return choices
})

/** 数据模板下拉选项 */
const templateSelectOptions = computed<SelectOption<string>[]>(() =>
  datasetChoices.value.map(choice => ({
    value: choice.id,
    label: choice.label,
    hint: choice.hint,
    searchText: `${choice.label} ${choice.template.code} ${choice.fileFormat}`,
  })),
)

/** 当前选中的数据模板组合 */
const selectedChoice = computed(() =>
  datasetChoices.value.find(choice => choice.id === selectedChoiceId.value)
  ?? datasetChoices.value[0],
)

/** 只列出支持所选格式的语言，没有匹配项时再列出模板的其他可用语言 */
const availableLocales = computed(() => {
  const choice = selectedChoice.value

  if (!choice) {
    return []
  }

  const matchedLocales = (choice.template.variants ?? [])
    .filter(variant => variant.formats.some(entry => entry.fileFormat === choice.fileFormat))
    .map(variant => variant.locale)

  if (matchedLocales.length > 0) {
    return sortExportLocales(matchedLocales)
  }

  const fallbackLocales = (choice.template.variants ?? [])
    .filter(variant => variant.formats.length > 0)
    .map(variant => variant.locale)

  return sortExportLocales(fallbackLocales)
})

/** 导出语言切换按钮选项 */
const localeOptions = computed(() =>
  buildExportLocaleOptions(availableLocales.value, t, false),
)

/** 本次导出使用的模板记录，按语言和格式匹配 */
const activeFormatEntry = computed<FileTemplateAvailableVariantFormatResult | undefined>(() => {
  const choice = selectedChoice.value

  if (!choice) {
    return undefined
  }

  const variant = findTemplateVariant(choice.template, exportLocale.value)
    ?? pickTemplateDisplayVariant(choice.template, appStore.locale)

  if (!variant) {
    return undefined
  }

  return variant.formats.find(entry => entry.fileFormat === choice.fileFormat)
    ?? variant.formats[0]
})

/** 当前模板是否声明了时间过滤字段 */
const hasTimeField = computed(() => Boolean(activeFormatEntry.value?.timeField))

/** 当前模板时间字段的展示名称 */
const timeFieldDisplayLabel = computed(() => {
  const entry = activeFormatEntry.value

  if (!entry?.timeField) {
    return ''
  }

  return entry.timeFieldLabel ?? entry.timeField
})

/** 当前模板允许的最长时间跨度（天），留空或不大于 0 时不限 */
const maxSpanDays = computed<Nullable<number>>(() => {
  const limit = activeFormatEntry.value?.maxSpanDays

  return limit != null && limit > 0
    ? limit
    : null
})

/** 时间字段右侧提示文案 */
const timeRangeSpanText = computed(() => {
  const field = timeFieldDisplayLabel.value

  const limit = maxSpanDays.value

  if (field && limit != null) {
    return t('export.timeRangeFieldMaxDays', { field, days: limit })
  }
  if (field) {
    return t('export.timeRangeFieldUnlimited', { field })
  }
  if (limit != null) {
    return t('export.timeRangeMaxDaysOnly', { days: limit })
  }
  return ''
})

/** 只保留符合最大跨度的快捷选项，未设上限时显示全部 */
const allowedPresetKeys = computed<LocalDateRangePreset[] | undefined>(() => {
  const limit = maxSpanDays.value

  if (limit == null) {
    return undefined
  }

  return ALL_DATE_PRESETS.filter((preset) => {
    const sampleRange = createPresetLocalDateRange('DATE', preset)

    return sampleRange != null && countLocalDateRangeDays(sampleRange) <= limit
  })
})

/** 时间范围校验错误文案 */
const timeRangeError = computed(() => {
  if (!hasTimeField.value) {
    return ''
  }

  const limit = maxSpanDays.value

  if (limit != null && !timeRange.value) {
    return t('export.timeRangeRequired')
  }
  if (limit != null && timeRange.value && countLocalDateRangeDays(timeRange.value) > limit) {
    return t('export.timeRangeSpanExceeded', { max: limit })
  }
  return ''
})

/** 本次导出勾选的列表筛选条件 */
const selectedConditionList = computed(() => {
  const selected = new Set(selectedFilterIds.value)

  return filterConditionList.value.filter(condition => selected.has(condition.id))
})

/** 已勾选导出列数量 */
const selectedColumnCount = computed(() =>
  columnEntries.value.filter(column => column.selected).length,
)

/** 是否已勾选所有可选且未锁定的列 */
const allOptionalSelected = computed(() => {
  const optionalList = columnEntries.value.filter(column => !column.locked && column.optional)

  return optionalList.every(column => column.selected)
})

/** 提交按钮是否可点击 */
const canSubmit = computed(() =>
  Boolean(activeFormatEntry.value?.templateId)
  && !timeRangeError.value
  && selectedColumnCount.value > 0
  && !exportTask.submitting.value,
)

/**
 * 判断某条列表筛选条件是否处于选中状态
 *
 * @param conditionId 条件标识
 * @returns 是否选中
 */
function isConditionSelected(conditionId: string): boolean {
  return selectedFilterIds.value.includes(conditionId)
}

/**
 * 切换某条列表筛选条件标签的选中状态
 *
 * @param conditionId 条件标识
 */
function toggleCondition(conditionId: string) {
  if (selectedFilterIds.value.includes(conditionId)) {
    selectedFilterIds.value = selectedFilterIds.value.filter(id => id !== conditionId)
  }
  else {
    selectedFilterIds.value = [...selectedFilterIds.value, conditionId]
  }
}

/**
 * 按模板列定义重置列清单与勾选状态
 *
 * @param entry 当前选中的模板格式配置
 */
function resetColumnEntries(entry?: FileTemplateAvailableVariantFormatResult) {
  if (!entry) {
    columnEntries.value = []
    return
  }

  columnEntries.value = (entry.columns ?? []).map(column => ({
    ...column,
    selected: column.locked || !column.optional || column.defaultSelected,
  }))
}

/**
 * 设置指定列的勾选状态，锁定列或必选列不可取消
 *
 * @param key 列字段键
 * @param checked 目标勾选状态
 */
function setColumnSelected(key: string, checked: boolean) {
  columnEntries.value = columnEntries.value.map((column) => {
    if (column.key !== key) {
      return column
    }
    if (column.locked || !column.optional) {
      return { ...column, selected: true }
    }
    return { ...column, selected: checked }
  })
}

/** 勾选全部未锁定的可选导出列 */
function selectAllColumns() {
  columnEntries.value = columnEntries.value.map(column => ({
    ...column,
    selected: true,
  }))
}

/** 恢复模板预设的列顺序和勾选状态 */
function resetColumns() {
  resetColumnEntries(activeFormatEntry.value)
}

/**
 * 只调整锁定列之间的顺序，使其与模板一致，其他列保留用户排好的位置
 *
 * @param rows 调整顺序后的导出列
 * @param sourceColumns 模板声明的原始列定义
 * @returns 恢复锁定列相对顺序后的导出列
 */
function normalizeLockedColumnOrder(
  rows: readonly DatasetColumnRow[],
  sourceColumns: readonly ExportDatasetColumnResult[],
): DatasetColumnRow[] {
  const expectedLockedKeys = sourceColumns
    .filter(column => column.locked)
    .map(column => column.key)

  const currentLockedKeys = rows
    .filter(column => column.locked)
    .map(column => column.key)

  if (expectedLockedKeys.every((key, index) => currentLockedKeys[index] === key)) {
    return [...rows]
  }

  const rowMap = new Map(rows.map(row => [row.key, row]))

  let lockedCursor = 0

  return rows.map((row) => {
    if (!row.locked) {
      return row
    }

    const expectedKey = expectedLockedKeys[lockedCursor]

    lockedCursor += 1

    const matched = expectedKey
      ? rowMap.get(expectedKey)
      : undefined

    return matched ?? row
  })
}

/** 拖动后若锁定列的相对顺序发生变化，按模板顺序还原 */
function handleColumnReorder() {
  const sourceColumns = activeFormatEntry.value?.columns

  if (!sourceColumns) {
    return
  }

  columnEntries.value = normalizeLockedColumnOrder(columnEntries.value, sourceColumns)
}

/**
 * 将未锁定的列上移或下移一位
 *
 * @param index 当前行索引
 * @param delta 移动方向，-1 上移，1 下移
 */
function moveColumn(index: number, delta: -1 | 1) {
  const targetIndex = index + delta

  if (targetIndex < 0 || targetIndex >= columnEntries.value.length) {
    return
  }

  const current = columnEntries.value[index]

  if (!current || current.locked) {
    return
  }

  const next = [...columnEntries.value]

  const swapped = next[targetIndex]

  if (!swapped) {
    return
  }

  next[targetIndex] = current
  next[index] = swapped

  const sourceColumns = activeFormatEntry.value?.columns

  columnEntries.value = sourceColumns
    ? normalizeLockedColumnOrder(next, sourceColumns)
    : next
}

/**
 * 模板没有时间字段时清空日期，否则沿用当前日期范围，未填写或超限时使用默认值
 *
 * @param entry 模板格式配置
 */
function syncDefaultTimeRange(entry?: FileTemplateAvailableVariantFormatResult) {
  if (!entry?.timeField) {
    timeRange.value = undefined
    return
  }

  const limit = entry.maxSpanDays != null && entry.maxSpanDays > 0
    ? entry.maxSpanDays
    : null

  if (
    timeRange.value
    && (limit == null || countLocalDateRangeDays(timeRange.value) <= limit)
  ) {
    return
  }

  const defaultDays = limit != null
    ? Math.min(DEFAULT_TIME_SPAN_DAYS, limit)
    : DEFAULT_TIME_SPAN_DAYS

  timeRange.value = createRecentLocalDateRange('DATE', defaultDays)
}

/**
 * 用 AND 组合勾选的列表条件，未启用筛选或没有勾选时返回 null
 *
 * @returns 应用筛选且至少勾选一项时返回 AND 分组，否则返回 null
 */
function buildFilterGroup(): Nullable<FilterGroup> {
  if (!applyListFilter.value || selectedConditionList.value.length === 0) {
    return null
  }

  return {
    nodeType: FILTER_EXPRESSION_NODE_TYPE.GROUP,
    logic: FILTER_EXPRESSION_LOGIC.AND,
    children: selectedConditionList.value.map(condition => condition.node),
  }
}

/** 提交数据导出任务 */
async function handleSubmit() {
  const entry = activeFormatEntry.value

  if (!entry?.templateId || !canSubmit.value) {
    return
  }

  const params: ExportDataCommandParams = {
    templateId: entry.templateId,
    locale: exportLocale.value,
    timeRange: entry.timeField && timeRange.value
      ? {
          field: entry.timeField,
          start: timeRange.value.start,
          end: timeRange.value.end,
        }
      : null,
    filter: buildFilterGroup(),
    columns: columnEntries.value
      .filter(column => column.selected)
      .map(column => column.key),
  }

  await exportTask.submitDatasetExport(() => props.submit(params), {
    message: t('export.submittedDataset'),
  })
}

// 打开弹框时重新加载数据模板并初始化筛选项状态
watch(open, (isOpen) => {
  if (!isOpen) {
    return
  }

  selectedChoiceId.value = ''
  exportLocale.value = pickDefaultExportLocale(SUPPORTED_LOCALES, undefined, appStore.locale)
  timeRange.value = undefined
  columnEntries.value = []

  const initialConditions = filterConditionList.value

  applyListFilter.value = initialConditions.length > 0
  selectedFilterIds.value = initialConditions.map(condition => condition.id)

  void loadTemplates()
}, { immediate: true })

// 模板加载后保留仍然有效的选择，否则选中第一项
watch(datasetChoices, (choices) => {
  if (!open.value || choices.length === 0) {
    return
  }
  if (!choices.some(choice => choice.id === selectedChoiceId.value)) {
    selectedChoiceId.value = choices[0].id
  }
})

// 切换模板或格式时保留仍可用的导出语言，否则使用默认语言
watch(selectedChoice, (choice) => {
  if (!choice) {
    return
  }

  const locales = availableLocales.value

  if (!locales.includes(exportLocale.value)) {
    exportLocale.value = pickDefaultExportLocale(locales, undefined, appStore.locale)
  }
})

// 模板 ID 变化时重置导出列，日期范围仍符合新模板限制时保留
watch(activeFormatEntry, (entry, previous) => {
  if (!open.value) {
    return
  }
  if (!entry) {
    columnEntries.value = []
    timeRange.value = undefined
    return
  }
  if (entry.templateId !== previous?.templateId) {
    resetColumnEntries(entry)
  }
  syncDefaultTimeRange(entry)
}, { immediate: true })
</script>

<template>
  <FormDialog
    v-model:open="open"
    :title="dialogTitle"
    width="lg"
    :ok-text="t('export.start')"
    :ok-disabled="!canSubmit"
    :loading="exportTask.submitting.value"
    @submit="handleSubmit"
  >
    <LoadingState v-if="templates.loading.value" />

    <NoticeBar v-else-if="loadFailed" tone="destructive" variant="bordered">
      <div class="row-between gap-base">
        <span>{{ t('export.loadFailed') }}</span>
        <Button type="button" variant="outline" size="sm" @click="loadTemplates()">
          <RotateCw aria-hidden="true" />
          {{ t('common.retry') }}
        </Button>
      </div>
    </NoticeBar>

    <p v-else-if="datasetChoices.length === 0" class="state-empty-muted">
      {{ t('export.noDatasetTemplate') }}
    </p>

    <div v-else class="col gap-base">
      <FormGrid :columns="2">
        <FormField
          :label="t('export.template')"
          required
          :class="availableLocales.length <= 1 ? 'md:col-span-2' : undefined"
        >
          <template v-if="activeFormatEntry?.fileFormat" #after-label>
            <span class="font-mono text-caption-muted">{{ activeFormatEntry.fileFormat }}</span>
          </template>
          <template #default="{ control }">
            <OptionSelect
              v-bind="control"
              v-model="selectedChoiceId"
              :options="templateSelectOptions"
              search-mode="auto"
              :placeholder="t('export.selectTemplate')"
            />
          </template>
        </FormField>

        <FormField
          v-if="availableLocales.length > 1"
          :label="t('export.language')"
        >
          <SegmentedButtonGroup
            v-model="exportLocale"
            :options="localeOptions"
            fill
          />
        </FormField>

        <FormField
          v-if="hasTimeField"
          :label="t('export.timeRange')"
          :required="maxSpanDays != null"
          :errors="timeRangeError"
        >
          <template v-if="timeRangeSpanText" #after-label>
            <span class="text-caption-muted">{{ timeRangeSpanText }}</span>
          </template>
          <template #default="{ control }">
            <FormDateRangePicker
              v-bind="control"
              v-model="timeRange"
              value-kind="DATE"
              :preset-keys="allowedPresetKeys"
              :clearable="maxSpanDays == null"
              :placeholder="t('export.timeRangePlaceholder')"
              class="w-full"
            />
          </template>
        </FormField>

        <FormField
          :label="t('export.listFilter')"
          :class="!hasTimeField ? 'md:col-span-2' : undefined"
        >
          <template v-if="filterConditionList.length === 0" #after-label>
            <span class="text-caption-muted">{{ t('export.noListFilter') }}</span>
          </template>
          <LabeledCheckbox
            v-model="applyListFilter"
            :label="t('export.applyListFilter')"
            :disabled="filterConditionList.length === 0"
          />
        </FormField>
      </FormGrid>

      <div
        v-if="applyListFilter && filterConditionList.length > 0"
        class="col gap-tight rounded-md border surface-subtle p-tight"
      >
        <div class="row flex-wrap gap-tight">
          <PlainButton
            v-for="condition in filterConditionList"
            :key="condition.id"
            type="button"
            :aria-pressed="isConditionSelected(condition.id)"
            class="option-row h-control-tight! border text-xs transition-colors"
            :class="isConditionSelected(condition.id)
              ? 'border-primary bg-selection font-medium text-selection-foreground'
              : 'border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground'"
            @click="toggleCondition(condition.id)"
          >
            <Check v-if="isConditionSelected(condition.id)" class="size-3.5 shrink-0" aria-hidden="true" />
            <Plus v-else class="size-3.5 shrink-0" aria-hidden="true" />
            <span>{{ condition.label }}: {{ condition.valueLabel }}</span>
          </PlainButton>
        </div>
        <p class="text-caption-muted">
          {{ t('export.filterChipsHint', { selected: selectedConditionList.length, total: filterConditionList.length }) }}
        </p>
      </div>

      <div v-if="columnEntries.length > 0" class="col gap-tight">
        <div class="row-between gap-tight">
          <div class="row gap-tight">
            <span class="text-sm font-medium">{{ t('export.columns') }}</span>
            <span class="text-caption-muted">
              {{ t('export.columnsSelectedCount', { selected: selectedColumnCount, total: columnEntries.length }) }}
            </span>
          </div>
          <div class="row gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              class="h-control-tight px-tight text-xs"
              :disabled="allOptionalSelected || exportTask.submitting.value"
              @click="selectAllColumns"
            >
              {{ t('export.selectAllColumns') }}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              class="h-control-tight px-tight text-xs"
              :disabled="exportTask.submitting.value"
              @click="resetColumns"
            >
              {{ t('export.resetColumns') }}
            </Button>
          </div>
        </div>

        <div class="max-h-64 overflow-auto rounded-md border border-border p-1">
          <VueDraggable
            v-model="columnEntries"
            :animation="150"
            handle="[data-column-drag]"
            filter="[data-column-fixed]"
            :prevent-on-filter="false"
            class="option-list"
            @end="handleColumnReorder"
          >
            <div
              v-for="(column, index) in columnEntries"
              :key="column.key"
              :data-column-fixed="column.locked ? '' : undefined"
              :class="cn(
                'group option-row min-h-control-spacious justify-between',
                column.locked ? 'surface-subtle text-muted-foreground' : 'hover:bg-accent',
              )"
            >
              <div class="row min-w-0 flex-1 gap-tight">
                <GripVertical
                  v-if="!column.locked"
                  data-column-drag
                  class="size-3.5 shrink-0 cursor-grab text-muted-foreground active:cursor-grabbing"
                  aria-hidden="true"
                />
                <span v-else class="row-center size-3.5 shrink-0 text-muted-foreground">
                  <Lock class="size-3" aria-hidden="true" />
                </span>

                <Checkbox
                  :model-value="column.selected"
                  :disabled="column.locked || !column.optional"
                  :aria-label="column.header"
                  @update:model-value="(value: boolean | 'indeterminate') => setColumnSelected(column.key, value === true)"
                />

                <span
                  class="min-w-0 flex-1 truncate"
                  :class="(!column.locked && column.optional) && 'cursor-pointer'"
                  @click="!column.locked && column.optional && setColumnSelected(column.key, !column.selected)"
                >
                  {{ column.header }}
                </span>

                <span v-if="column.letter" class="shrink-0 font-mono text-caption-muted">
                  {{ column.letter }}
                </span>
              </div>

              <div class="row shrink-0 gap-tight">
                <span v-if="column.locked" class="shrink-0 text-caption-muted">
                  {{ t('export.lockedColumnHint') }}
                </span>
                <span v-else-if="!column.optional" class="shrink-0 text-caption-muted">
                  {{ t('export.requiredColumnHint') }}
                </span>

                <div v-if="!column.locked" class="row-hover-actions">
                  <ActionIconButton
                    :label="t('export.moveColumnUp')"
                    :disabled="index === 0 || exportTask.submitting.value"
                    @click="moveColumn(index, -1)"
                  >
                    <ChevronUp aria-hidden="true" />
                  </ActionIconButton>
                  <ActionIconButton
                    :label="t('export.moveColumnDown')"
                    :disabled="index === columnEntries.length - 1 || exportTask.submitting.value"
                    @click="moveColumn(index, 1)"
                  >
                    <ChevronDown aria-hidden="true" />
                  </ActionIconButton>
                </div>
              </div>
            </div>
          </VueDraggable>
        </div>
      </div>
    </div>
  </FormDialog>
</template>
