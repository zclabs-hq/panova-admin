<script setup lang="ts">
import type { LocalDateRange } from '@panova/framework/lib/dayjs'
import type { TableFilterFieldResult } from '@panova/framework/service/api'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { FilterRuleDraft } from '../types'
import { CircleMinus } from '@lucide/vue'
import { FormDateRangePicker } from '@panova/framework/components/form'
import { FILTER_EXPRESSION_NODE_TYPE, FILTER_VALUE_KIND } from '@panova/framework/enums'
import { InputGroupLabel, InputGroupSelect, InputGroupTextInput } from '@panova/ui/components/ui-ext/input-group'
import { Button } from '@panova/ui/components/ui/button'
import { InputGroup } from '@panova/ui/components/ui/input-group'
import { cn } from '@panova/ui/lib/cn'
import { isPresent, toInputString } from '@panova/utils/value'
import { computed, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { createBooleanFilterOptions, parseBooleanOption } from '../boolean-options'
import { injectTableFilterContext } from '../composables/useTableFilterContext'
import { FILTER_TEXT_MAX_LENGTH } from '../constants'
import { basicFilterFieldSpanClass } from '../filter-field-layout'
import { operatorUsesMultipleValues } from '../operators'
import { getFilterValueControl, readFilterRange } from '../value-control'
import AdvancedFilterValue from './AdvancedFilterValue.vue'

// 基础筛选栏：按已启用字段铺一排条件
defineOptions({ name: 'BasicFilterBar' })

const props = defineProps<{
  /** 只显示前几个字段，其余字段仍保留草稿和已填值；不传时全部显示 */
  limit?: number
}>()

const { t } = useI18n()

/** 当前表格已启用字段及基础筛选值的读写入口 */
const ctx = injectTableFilterContext()

/** 本次渲染的字段；草稿和选项仍按全部字段维护，展开收起不丢输入 */
const renderedFields = computed(() => props.limit == null
  ? ctx.visibleFields.value
  : ctx.visibleFields.value.slice(0, props.limit))

/**
 * 优先读取用户已选操作符，缺失时使用字段默认值
 * @param field 当前基础栏字段配置
 */
function currentOperator(field: TableFilterFieldResult) {
  return ctx.getBasicFieldOperator(field.fieldKey) ?? field.defaultOperator
}

/** 输入框保留未提交文本，避免数字转换影响用户正在键入的内容 */
const textDrafts = shallowRef<Record<string, string>>({})

/** 布尔字段的本地化单选项 */
const booleanOptions = computed(() => createBooleanFilterOptions(t))

watch(
  [
    () => ctx.visibleFields.value,
    () => ctx.appliedFilter.value,
    () => ctx.basicFillVersion.value,
  ],
  ([nextFields]) => {
    // 视图恢复会整批替换条件，本地文本也要跟着重建，不能保留上一个视图的输入
    const nextDrafts: Record<string, string> = {}

    for (const field of nextFields) {
      if (field.valueKind !== FILTER_VALUE_KIND.TEXT && field.valueKind !== FILTER_VALUE_KIND.NUMBER) {
        continue
      }
      nextDrafts[field.fieldKey] = toInputString(ctx.getBasicFieldValue(field.fieldKey))
    }

    textDrafts.value = nextDrafts
  },
  { immediate: true },
)

/**
 * 文本和数字用输入框，范围和选项字段使用其他控件
 * @param field 待判断控件类型的字段配置
 */
function isTextField(field: TableFilterFieldResult) {
  return getFilterValueControl(field, currentOperator(field)) === 'input'
    && (field.valueKind === FILTER_VALUE_KIND.TEXT || field.valueKind === FILTER_VALUE_KIND.NUMBER)
}

/**
 * 日期范围用独立的起止选择器
 * @param field 待判断日期范围的字段配置
 */
function isDateRangeField(field: TableFilterFieldResult) {
  return getFilterValueControl(field, currentOperator(field)) === 'dateRange'
}

/**
 * 布尔和下拉选项用单选，多选交给高级筛选的值控件
 * @param field 待判断单选控件的字段配置
 */
function isSelectField(field: TableFilterFieldResult) {
  const control = getFilterValueControl(field, currentOperator(field))

  return (control === 'boolean' || control === 'options') && !operatorUsesMultipleValues(currentOperator(field))
}

/** 字典和固定选项都在内存里，字段、操作符或语言变化时一并重建，不沿用上一张表的选项 */
const selectOptions = computed<Record<string, SelectOption[]>>(() => Object.fromEntries(ctx.visibleFields.value
  .filter(isSelectField)
  .map(field => [
    field.fieldKey,
    field.valueKind === FILTER_VALUE_KIND.BOOLEAN
      ? booleanOptions.value
      : ctx.getFieldOptions(field),
  ])))

/**
 * 读取日期范围值，缺失的一端补为空串
 * @param field 日期范围字段配置
 */
function currentRange(field: TableFilterFieldResult): LocalDateRange | undefined {
  const range = readFilterRange(ctx.getBasicFieldValue(field.fieldKey))

  if (range == null || (typeof range.start !== 'string' && typeof range.end !== 'string')) {
    return undefined
  }
  return {
    start: typeof range.start === 'string'
      ? range.start
      : '',
    end: typeof range.end === 'string'
      ? range.end
      : '',
  }
}

/**
 * 判断日期范围是否至少填写了一端
 * @param field 待判断是否已填区间的字段配置
 */
function hasCurrentRange(field: TableFilterFieldResult) {
  const range = currentRange(field)

  return range != null && (range.start.length > 0 || range.end.length > 0)
}

/**
 * 把基础筛选字段转换成规则草稿，供高级筛选值控件使用
 * @param field 要转换成规则草稿的字段配置
 */
function currentRule(field: TableFilterFieldResult): FilterRuleDraft {
  return {
    nodeType: FILTER_EXPRESSION_NODE_TYPE.RULE,
    fieldKey: field.fieldKey,
    operator: currentOperator(field),
    value: ctx.getBasicFieldValue(field.fieldKey),
    key: `basic-${field.fieldKey}`,
  }
}

/**
 * 下拉组件使用字符串值，布尔值转成是/否选项的值，提交变更时再还原
 * @param field 要读取当前值的字段配置
 */
function currentSelectValue(field: TableFilterFieldResult) {
  return toInputString(ctx.getBasicFieldValue(field.fieldKey))
}

/**
 * 只有已选值的显示文案解析完成后才让内容参与宽度计算
 * @param field 要决定输入宽度的字段配置
 */
function basicSelectWidthClass(field: TableFilterFieldResult) {
  const value = currentSelectValue(field)

  if (value === '') {
    return 'w-0 overflow-hidden'
  }

  const hasAvailableLabel = (selectOptions.value[field.fieldKey] ?? [])
    .some(option => String(option.value) === value)

  return hasAvailableLabel ? 'w-fit' : 'w-0 overflow-hidden'
}

/**
 * 输入过程只改草稿，点搜索后才重排字段
 * @param field 正在编辑的字段配置
 * @param value 输入框中的未提交文本
 */
function handleTextDraft(field: TableFilterFieldResult, value: string | number) {
  // 1. 保留输入框原始文本草稿，避免数字转换干扰正在输入的字符
  const text = String(value)

  textDrafts.value = { ...textDrafts.value, [field.fieldKey]: text }

  // 2. 去除首尾空白后按字段值类型转换为筛选条件值
  const draft = text.trim()

  let nextValue: string | number | undefined
  if (draft.length === 0) {
    nextValue = undefined
  }
  else if (field.valueKind === FILTER_VALUE_KIND.NUMBER) {
    nextValue = Number(draft)
  }
  else {
    nextValue = draft
  }
  ctx.updateBasicFieldValue(field.fieldKey, nextValue)
}

/**
 * 清空文本草稿，点搜索时才更新查询条件
 * @param field 要清空文本值的字段配置
 */
function handleTextClear(field: TableFilterFieldResult) {
  textDrafts.value = { ...textDrafts.value, [field.fieldKey]: '' }
  ctx.updateBasicFieldValue(field.fieldKey, undefined)
}

/**
 * 布尔选项还原为布尔值，其余选项保留原值
 * @param field 要更新选项值的字段配置
 * @param value 选择器返回的新值
 */
function handleSelectChange(field: TableFilterFieldResult, value: Nullable<string | number | boolean | ''>) {
  if (!isPresent(value)) {
    ctx.updateBasicFieldValue(field.fieldKey, undefined)
    return
  }
  ctx.updateBasicFieldValue(field.fieldKey, field.valueKind === FILTER_VALUE_KIND.BOOLEAN
    ? parseBooleanOption(value)
    : value)
}
</script>

<template>
  <InputGroup
    v-for="field in renderedFields"
    :key="field.fieldKey"
    :class="cn(
      'group/quick-filter relative overflow-visible',
      basicFilterFieldSpanClass(field),
      !field.basicBarPinned && !field.queryRequired && 'any-pointer-coarse:h-auto',
    )"
  >
    <InputGroupLabel>{{ field.label }}</InputGroupLabel>
    <InputGroupTextInput
      v-if="isTextField(field)"
      :model-value="textDrafts[field.fieldKey] ?? ''"
      :maxlength="field.valueKind === FILTER_VALUE_KIND.TEXT ? FILTER_TEXT_MAX_LENGTH : undefined"
      :placeholder="t('fields.inputPlaceholder', { label: field.label })"
      :aria-label="field.label"
      input-class="min-w-0 [field-sizing:content]"
      @update:model-value="value => handleTextDraft(field, value)"
      @clear="handleTextClear(field)"
    />
    <InputGroupSelect
      v-else-if="isSelectField(field)"
      :aria-label="field.label"
      :model-value="currentSelectValue(field)"
      :options="selectOptions[field.fieldKey] ?? []"
      :placeholder="t('fields.selectPlaceholder', { label: field.label })"
      :class="basicSelectWidthClass(field)"
      @update:model-value="value => handleSelectChange(field, value)"
    />
    <FormDateRangePicker
      v-else-if="isDateRangeField(field)"
      variant="group"
      :value-kind="field.valueKind === FILTER_VALUE_KIND.DATETIME ? FILTER_VALUE_KIND.DATETIME : FILTER_VALUE_KIND.DATE"
      :model-value="currentRange(field)"
      :aria-label="field.label"
      :placeholder="t('fields.selectPlaceholder', { label: field.label })"
      :class="hasCurrentRange(field) ? 'w-fit' : 'w-0 overflow-hidden'"
      @update:model-value="(value: LocalDateRange | undefined) => ctx.updateBasicFieldValue(field.fieldKey, value)"
    />
    <div v-else class="min-w-0 flex-1">
      <AdvancedFilterValue
        :rule="currentRule(field)"
        :field="field"
        :options="ctx.getFieldOptions(field)"
        variant="group"
        @change="value => ctx.updateBasicFieldValue(field.fieldKey, value)"
      />
    </div>
    <Button
      v-if="!field.basicBarPinned && !field.queryRequired"
      type="button"
      variant="ghost"
      size="icon-sm"
      class="absolute -top-2 -right-2 size-6 rounded-full bg-muted p-0 text-muted-foreground opacity-0 shadow-xs transition-opacity group-focus-within/quick-filter:opacity-100 group-hover/quick-filter:opacity-100 hover:bg-muted hover:text-foreground any-pointer-coarse:static any-pointer-coarse:size-11 any-pointer-coarse:shrink-0 any-pointer-coarse:bg-transparent any-pointer-coarse:opacity-100 any-pointer-coarse:shadow-none"
      :aria-label="t('advancedFilter.removeBasicField', { label: field.label })"
      @click="ctx.removeVisibleField(field.fieldKey)"
    >
      <CircleMinus class="size-3.5" aria-hidden="true" />
    </Button>
  </InputGroup>
</template>
