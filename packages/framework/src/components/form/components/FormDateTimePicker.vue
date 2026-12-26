<script setup lang="ts">
import type { DateValue } from 'reka-ui/date'
import type { HTMLAttributes } from 'vue'
import type { CalendarTimeParts } from '../utils/date-value'
import { Clock3 } from '@lucide/vue'
import { ClearableControl } from '@panova/ui/components/ui-ext/clearable'
import { Popover, PopoverContent, PopoverTrigger } from '@panova/ui/components/ui/popover'
import { Separator } from '@panova/ui/components/ui/separator'
import { useFieldPlaceholder } from '@panova/ui/composables/useFieldPlaceholder'
import { cn } from '@panova/ui/lib/cn'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed } from 'vue'
import { formatCalendarDate, parseCalendarDate, parseTimeParts } from '../utils/date-value'
import FormCalendar from './FormCalendar.vue'
import FormPickerTrigger from './FormPickerTrigger.vue'
import FormTimeSelect from './FormTimeSelect.vue'

// ISO 时间点按业务时区回显；编辑时输出本地时间，由请求边界转换为 UTC；id、aria-* 原样传给触发按钮
defineOptions({ name: 'FormDateTimePicker', inheritAttrs: false })

const props = withDefaults(defineProps<{
  /** ISO 时间点或本地日期时间文本 */
  modelValue?: Nullable<string>
  /** 未选中时显示的提示 */
  placeholder?: string
  /** 禁止打开或编辑日期时间 */
  disabled?: boolean
  /** default 独立描边；group 嵌进 InputGroup，不再画第二层盒子 */
  variant?: 'default' | 'group'
  /** 已选时显示清除按钮，用于可以留空的时间 */
  clearable?: boolean
  /** 追加到外层容器的样式类，用于控制尺寸 */
  class?: HTMLAttributes['class']
}>(), {
  modelValue: '',
  disabled: false,
  variant: 'default',
  clearable: false,
})

const emit = defineEmits<{
  /** YYYY-MM-DDTHH:mm 格式的本地时间，清空时为空字符串 */
  'update:modelValue': [value: string]
}>()

/** 未选择日期时间时显示的提示 */
const placeholder = useFieldPlaceholder('select', props)

/** 日期时间弹层的受控开关 */
const { state: open, setValue: setPickerOpen } = useBoolean()

/** 从外部时间文本提取日历日期 */
const selectedDate = computed<DateValue | undefined>(() => parseCalendarDate(props.modelValue))

/** 未写时分时按 00:00 显示 */
const selectedTime = computed(() => parseTimeParts(props.modelValue))

/** 触发按钮显示本地日期时间或未选中提示 */
const displayValue = computed(() => selectedDate.value == null
  ? placeholder.value
  : `${formatCalendarDate(selectedDate.value)} ${selectedTime.value.hour}:${selectedTime.value.minute}`,
)

/** 允许清除、未禁用且已有日期时显示清除按钮 */
const showClear = computed(() => props.clearable && !props.disabled && selectedDate.value != null)

/**
 * 按后端表单协议拼接日期和时间，保留本地时间语义
 * @param date 当前选中的日历日期
 * @param time 两位文本的时分
 */
function emitValue(date: DateValue, time: CalendarTimeParts) {
  emit('update:modelValue', `${formatCalendarDate(date)}T${time.hour}:${time.minute}`)
}

/** 清空已选时间并收起弹层 */
function handleClear() {
  emit('update:modelValue', '')
  setPickerOpen(false)
}

/**
 * 改日期时沿用当前时分，没有时间则填 00:00；选中后立即回写，不必再点确认
 * @param value 新选中的日历日期，空值表示清空
 */
function handleDateUpdate(value: DateValue | undefined) {
  if (value == null) {
    emit('update:modelValue', '')
    return
  }
  emitValue(value, selectedTime.value)
}

/**
 * 日期选定后改时分立即回写
 * @param time 新的时分
 */
function handleTimeUpdate(time: CalendarTimeParts) {
  if (selectedDate.value != null) {
    emitValue(selectedDate.value, time)
  }
}
</script>

<template>
  <Popover :open="open" @update:open="setPickerOpen">
    <ClearableControl
      :clearable="showClear"
      :disabled="props.disabled"
      :class="cn(props.variant === 'group' && 'min-w-0 flex-1', props.class)"
      @clear="handleClear"
    >
      <PopoverTrigger as-child>
        <FormPickerTrigger
          v-bind="$attrs"
          :label="displayValue"
          :empty="selectedDate == null"
          :variant="props.variant"
          :disabled="props.disabled"
        />
      </PopoverTrigger>
    </ClearableControl>
    <PopoverContent class="w-auto p-0" align="start">
      <FormCalendar :model-value="selectedDate" @update:model-value="handleDateUpdate" />
      <Separator />
      <div class="row gap-tight p-tight">
        <Clock3 class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <FormTimeSelect
          :model-value="selectedTime"
          :disabled="selectedDate == null"
          @update:model-value="handleTimeUpdate"
        />
      </div>
    </PopoverContent>
  </Popover>
</template>
