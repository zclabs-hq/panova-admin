<script setup lang="ts">
import type { CalendarTimeParts } from '../utils/date-value'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { isPresent } from '@panova/utils/value'
import { useI18n } from 'vue-i18n'
import { HOUR_OPTIONS, MINUTE_OPTIONS, TIME_SELECT_LIST } from '../utils/date-value'

// 时分选择：小时、分钟两个下拉，日期时间与日期范围选择器共用
defineOptions({ name: 'FormTimeSelect' })

const props = withDefaults(defineProps<{
  /** 当前时分，均为两位文本 */
  modelValue: CalendarTimeParts
  /** 读屏时加在“小时”“分钟”前面的名称，如“开始” */
  label?: string
  /** 日期未选时禁用 */
  disabled?: boolean
}>(), {
  label: '',
  disabled: false,
})

const emit = defineEmits<{
  /** 改动一项后的完整时分 */
  'update:modelValue': [value: CalendarTimeParts]
}>()

const { t } = useI18n()

/**
 * 下拉框的读屏名称，有 label 时拼成“开始 小时”
 * @param unit 小时或分钟的文案
 */
function ariaLabelOf(unit: string) {
  return props.label
    ? `${props.label} ${unit}`
    : unit
}

/**
 * 只替换本次改动的小时或分钟，另一项沿用当前值
 * @param part 改动的是小时还是分钟
 * @param value 下拉框回写的候选值
 */
function handleUpdate(part: keyof CalendarTimeParts, value: Nullable<string | number | boolean | ''>) {
  if (!isPresent(value)) {
    return
  }
  emit('update:modelValue', {
    ...props.modelValue,
    [part]: String(value),
  })
}
</script>

<template>
  <div class="grid grid-cols-[minmax(5rem,1fr)_auto_minmax(5rem,1fr)] items-center gap-tight">
    <OptionSelect
      v-bind="TIME_SELECT_LIST"
      :aria-label="ariaLabelOf(t('fields.hour'))"
      :model-value="props.modelValue.hour"
      :options="HOUR_OPTIONS"
      search-mode="none"
      :disabled="props.disabled"
      @update:model-value="value => handleUpdate('hour', value)"
    />
    <span class="text-muted-foreground">:</span>
    <OptionSelect
      v-bind="TIME_SELECT_LIST"
      :aria-label="ariaLabelOf(t('fields.minute'))"
      :model-value="props.modelValue.minute"
      :options="MINUTE_OPTIONS"
      search-mode="none"
      :disabled="props.disabled"
      @update:model-value="value => handleUpdate('minute', value)"
    />
  </div>
</template>
