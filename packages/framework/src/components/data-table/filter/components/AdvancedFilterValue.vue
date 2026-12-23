<script setup lang="ts">
import type { TableFilterFieldResult } from '@panova/framework/service/api'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { FilterRuleDraft } from '../types'
import { ChevronDown } from '@lucide/vue'
import { FormDatePicker, FormDateRangePicker, FormDateTimePicker } from '@panova/framework/components/form'
import { FILTER_VALUE_KIND } from '@panova/framework/enums'
import { ClearTrigger } from '@panova/ui/components/ui-ext/clearable'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { InputGroupTextInput } from '@panova/ui/components/ui-ext/input-group'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { Button } from '@panova/ui/components/ui/button'
import { cn } from '@panova/ui/lib/cn'
import { isPresent, toInputString, toOptionalInputString } from '@panova/utils/value'
import { computed, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { createBooleanFilterOptions, parseBooleanOption } from '../boolean-options'
import { FILTER_TEXT_MAX_LENGTH } from '../constants'
import { operatorUsesMultipleValues } from '../operators'
import { formatSelectedOptionSummary } from '../option-summary'
import { getFilterValueControl, readFilterRange } from '../value-control'

// 按字段类型编辑一条规则的值
defineOptions({ name: 'AdvancedFilterValue' })

const props = withDefaults(defineProps<{
  /** 当前规则草稿 */
  rule: FilterRuleDraft
  /** 当前字段元数据 */
  field: TableFilterFieldResult
  /** 字段的全部下拉选项，没有选项来源时为空数组 */
  options: SelectOption<string>[]
  /** default 用于独立表单控件；group 嵌入 InputGroup 并复用外层描边 */
  variant?: 'default' | 'group'
}>(), {
  variant: 'default',
})

const emit = defineEmits<{
  /** 提交规则值变更 */
  change: [value: unknown]
}>()

const { t } = useI18n()

/** 操作符决定输入单值、多值或区间，字段类型和选项来源决定具体控件 */
const control = computed(() => getFilterValueControl(props.field, props.rule.operator))

/** 操作符是否要求多值数组 */
const usesMultipleValues = computed(() => operatorUsesMultipleValues(props.rule.operator))

/** 把多选规则值转换为控件字符串值 */
const selectedValues = computed(() => Array.isArray(props.rule.value)
  ? props.rule.value.map((value: unknown) => toInputString(value))
  : [],
)

/** 单选控件空值必须是 undefined，空字符串会被当成已选项 */
const selectedOptionValue = computed(() => toOptionalInputString(props.rule.value))

/** 多值文本输入期间的临时草稿 */
const textListDraft = shallowRef('')

/** 区间规则的起止端点 */
const range = computed(() => readFilterRange(props.rule.value))

/** 当前区间起点，非数字或文本时按空输入处理 */
const rangeStart = computed(() => toRangeInput(range.value?.start))

/** 当前区间终点，非数字或文本时按空输入处理 */
const rangeEnd = computed(() => toRangeInput(range.value?.end))

/** 选项回显允许暂时缺失；字段权限或数据变化后，未知值会单独列出供用户删除 */
const selectedOptionLabel = computed(() => props.options
  .find(option => option.value === selectedOptionValue.value)
  ?.label,
)

/** 已选值中能从选项里找到的名称 */
const selectedOptionLabels = computed(() => selectedValues.value
  .map(value => props.options.find(option => option.value === value)?.label)
  .filter((label): label is string => label != null))

/** 名称不全时改用已选数量摘要 */
const selectedOptionsSummary = computed(() => selectedOptionLabels.value.length === selectedValues.value.length
  ? formatSelectedOptionSummary(selectedOptionLabels.value)
  : t('advancedFilter.selectedCount', { count: selectedValues.value.length }))

/** 选项触发器是否处于空值状态 */
const optionTriggerEmpty = computed(() => usesMultipleValues.value
  ? selectedValues.value.length === 0
  : !isPresent(props.rule.value))

/** 按选中状态选择触发器文案，选项里找不到已选值时标为失效 */
const optionTriggerLabel = computed(() => {
  if (usesMultipleValues.value && selectedValues.value.length > 0) {
    return selectedOptionsSummary.value
  }
  if (selectedOptionLabel.value != null) {
    return selectedOptionLabel.value
  }
  return optionTriggerEmpty.value
    ? t('fields.selectPlaceholder', { label: props.field.label })
    : t('advancedFilter.optionInvalid')
})

/** 布尔字段可选的本地化值 */
const booleanOptions = computed(() => createBooleanFilterOptions(t))

/** 单值规则可直接用于输入框的标量 */
const scalarValue = computed(() => typeof props.rule.value === 'string' || typeof props.rule.value === 'number'
  ? props.rule.value
  : undefined,
)

/** 在选项里找不到名称的已选值 */
const unknownOptionValues = computed(() => {
  if (control.value !== 'options') {
    return []
  }
  if (usesMultipleValues.value) {
    return selectedValues.value.filter(value => !props.options.some(option => option.value === value))
  }
  if (!isPresent(props.rule.value) || selectedOptionLabel.value != null) {
    return []
  }
  return [
    String(props.rule.value),
  ]
})

/**
 * 把区间端点转换为输入框的值，非数字或文本时按空输入处理
 * @param value 区间的一侧端点
 */
function toRangeInput(value: unknown) {
  return typeof value === 'string' || typeof value === 'number'
    ? value
    : ''
}

/**
 * 选择选项；单选写回标量，多选写回数组
 * @param value 选项控件提交的单选值或多选数组
 */
function handleFilterOptionModel(value: unknown) {
  if (usesMultipleValues.value) {
    emit('change', Array.isArray(value)
      ? value.map(item => String(item))
      : [])
    return
  }
  if (!isPresent(value)) {
    emit('change', undefined)
    return
  }
  emit('change', String(value))
}

/** 清空选项值；多选恢复空数组，单选恢复未填写 */
function handleOptionClear() {
  emit('change', usesMultipleValues.value
    ? []
    : undefined)
}

/**
 * 保留多值文本的输入状态，失焦后再解析
 * @param value 逗号分隔输入框的新值
 */
function handleTextListChange(value: string | number) {
  textListDraft.value = String(value)
}

/** 在输入结束时解析多值文本，避免用户键入逗号后被立即回写覆盖 */
function handleTextListCommit() {
  const values = textListDraft.value.split(',').map(item => item.trim()).filter(Boolean)

  textListDraft.value = values.join(', ')
  emit('change', values)
}

/**
 * 更新范围的一端，同时保留另一端
 * @param side 本次修改的区间端点
 * @param value 该端点的新输入值
 */
function handleRangeChange(side: 'start' | 'end', value: string | number) {
  const current = typeof props.rule.value === 'object' && props.rule.value !== null
    ? props.rule.value
    : {}

  emit('change', { ...current, [side]: value })
}

/**
 * 提交单值输入；数字输入清空时不能把空字符串当作 0，按未填写处理
 * @param value 单值输入框的新值
 */
function handleScalarChange(value: string | number) {
  if (props.field.valueKind === FILTER_VALUE_KIND.NUMBER && value === '') {
    emit('change', undefined)
    return
  }
  emit('change', value)
}

/**
 * 从规则草稿中移除已失效的选项值
 * @param value 用户移除的未知选项值
 */
function handleRemoveUnknownOption(value: string) {
  if (usesMultipleValues.value) {
    emit('change', selectedValues.value.filter(item => item !== value))
    return
  }
  emit('change', undefined)
}

watch(
  selectedValues,
  (values) => {
    // 已选值变化时同步逗号草稿；只跟 selectedValues，避免用户正在输入时被 textListDraft 反向覆盖
    textListDraft.value = values.join(', ')
  },
  { immediate: true },
)
</script>

<template>
  <span v-if="control === 'none'" class="text-caption-muted">
    {{ t('advancedFilter.noValueRequired') }}
  </span>

  <FormDateRangePicker
    v-else-if="control === 'dateRange'"
    :variant="props.variant"
    class="min-w-0 lg:min-w-72"
    :value-kind="props.field.valueKind === FILTER_VALUE_KIND.DATETIME ? FILTER_VALUE_KIND.DATETIME : FILTER_VALUE_KIND.DATE"
    :model-value="rangeStart === '' && rangeEnd === ''
      ? undefined
      : { start: String(rangeStart), end: String(rangeEnd) }"
    :aria-label="props.field.label"
    :placeholder="t('fields.selectPlaceholder', { label: props.field.label })"
    @update:model-value="value => emit('change', value)"
  />

  <div
    v-else-if="control === 'numberRange'"
    :class="cn(
      'grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-tight',
      props.variant === 'group' ? 'w-full' : 'lg:min-w-60',
    )"
  >
    <TextInput
      class="min-w-0 flex-1"
      :input-class="props.variant === 'group' ? 'border-0 bg-transparent shadow-none focus-visible:ring-0 dark:bg-transparent' : undefined"
      type="number"
      :clearable="false"
      :model-value="rangeStart"
      :placeholder="t('advancedFilter.rangeStartPlaceholder', { label: props.field.label })"
      :aria-label="t('advancedFilter.rangeStart')"
      @update:model-value="value => handleRangeChange('start', value)"
    />
    <span class="text-caption-muted">{{ t('advancedFilter.rangeSeparator') }}</span>
    <TextInput
      class="min-w-0 flex-1"
      :input-class="props.variant === 'group' ? 'border-0 bg-transparent shadow-none focus-visible:ring-0 dark:bg-transparent' : undefined"
      type="number"
      :clearable="false"
      :model-value="rangeEnd"
      :placeholder="t('advancedFilter.rangeEndPlaceholder', { label: props.field.label })"
      :aria-label="t('advancedFilter.rangeEnd')"
      @update:model-value="value => handleRangeChange('end', value)"
    />
  </div>

  <OptionSelect
    v-else-if="control === 'boolean'"
    :model-value="selectedOptionValue"
    :options="booleanOptions"
    search-mode="none"
    :placeholder="t('fields.selectPlaceholder', { label: props.field.label })"
    class="w-32"
    @update:model-value="value => emit('change', parseBooleanOption(value))"
  />

  <OptionSelect
    v-else-if="control === 'options'"
    :multiple="usesMultipleValues"
    :model-value="usesMultipleValues
      ? selectedValues
      : selectedOptionValue"
    :options="props.options"
    search-mode="local"
    :clearable="usesMultipleValues ? selectedValues.length > 0 : props.rule.value != null && props.rule.value !== ''"
    :placeholder="t('fields.selectPlaceholder', { label: props.field.label })"
    :search-placeholder="t('advancedFilter.searchOptions')"
    content-class="min-w-64"
    :class="props.variant === 'group' ? 'min-w-0 flex-1' : 'lg:min-w-44'"
    @clear="handleOptionClear"
    @update:model-value="handleFilterOptionModel"
  >
    <template #trigger="{ open }">
      <Button
        type="button"
        :data-group-focus="props.variant === 'group' ? '' : undefined"
        :aria-label="props.field.label"
        variant="outline"
        size="sm"
        role="combobox"
        :aria-expanded="open"
        :class="props.variant === 'group'
          ? 'h-control w-full min-w-0 justify-between rounded-none border-0 bg-transparent px-tight font-normal shadow-none hover:bg-transparent focus-visible:ring-0 has-[>svg]:px-tight dark:bg-transparent dark:hover:bg-transparent'
          : 'w-full min-w-0 justify-between px-tight font-normal has-[>svg]:px-tight lg:min-w-44'"
      >
        <span class="truncate" :class="optionTriggerEmpty && 'text-muted-foreground'">
          {{ optionTriggerLabel }}
        </span>
        <ChevronDown class="size-3.5 text-muted-foreground" aria-hidden="true" />
      </Button>
    </template>

    <template #empty>
      {{ t('advancedFilter.emptyOptions') }}
    </template>

    <template v-if="unknownOptionValues.length > 0" #footer>
      <div class="col gap-1 border-t p-tight">
        <span class="text-caption-muted">
          {{ t('advancedFilter.unavailableOptionValues') }}
        </span>
        <span
          v-for="(value, index) in unknownOptionValues"
          :key="value"
          class="row gap-tight rounded border border-warning/50 bg-warning/5 px-tight py-0.5 text-xs"
        >
          <span class="truncate">{{ t('advancedFilter.invalidOptionLabel', { index: index + 1 }) }}</span>
          <span class="text-warning">{{ t('advancedFilter.optionInvalid') }}</span>
          <ClearTrigger
            inline
            class="ml-auto"
            :aria-label="t('advancedFilter.removeInvalidValue')"
            @clear="handleRemoveUnknownOption(value)"
          />
        </span>
      </div>
    </template>
  </OptionSelect>

  <component
    :is="props.variant === 'group' ? InputGroupTextInput : TextInput"
    v-else-if="control === 'textList'"
    :class="props.variant === 'group' ? 'w-full min-w-0' : 'min-w-0 lg:min-w-52'"
    :model-value="textListDraft"
    :aria-label="props.field.label"
    :placeholder="t('advancedFilter.multiValuePlaceholder', { label: props.field.label })"
    @update:model-value="handleTextListChange"
    @blur="handleTextListCommit"
    @keydown.enter.prevent="handleTextListCommit"
  />

  <FormDateTimePicker
    v-else-if="control === 'datetime'"
    class="h-control min-w-0 lg:min-w-44"
    :variant="props.variant"
    :model-value="String(scalarValue ?? '')"
    :placeholder="t('fields.selectPlaceholder', { label: props.field.label })"
    @update:model-value="handleScalarChange"
  />

  <FormDatePicker
    v-else-if="control === 'date'"
    class="min-w-0 lg:min-w-44"
    :variant="props.variant"
    :model-value="String(scalarValue ?? '')"
    :placeholder="t('fields.selectPlaceholder', { label: props.field.label })"
    @update:model-value="handleScalarChange"
  />

  <component
    :is="props.variant === 'group' ? InputGroupTextInput : TextInput"
    v-else
    :class="props.variant === 'group' ? 'w-full min-w-0' : 'min-w-0 lg:min-w-44'"
    :type="props.field.valueKind === FILTER_VALUE_KIND.NUMBER ? 'number' : 'text'"
    :model-value="scalarValue"
    :aria-label="props.field.label"
    :maxlength="props.field.valueKind === FILTER_VALUE_KIND.TEXT ? FILTER_TEXT_MAX_LENGTH : undefined"
    :placeholder="t('fields.inputPlaceholder', { label: props.field.label })"
    @update:model-value="handleScalarChange"
  />
</template>
