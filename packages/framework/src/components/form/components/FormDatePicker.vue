<script setup lang="ts">
import type { DateValue } from 'reka-ui/date'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@panova/ui/components/ui/popover'
import { useFieldPlaceholder } from '@panova/ui/composables/useFieldPlaceholder'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed } from 'vue'
import { formatCalendarDate, parseCalendarDate } from '../utils/date-value'
import FormCalendar from './FormCalendar.vue'
import FormPickerTrigger from './FormPickerTrigger.vue'

// 单日期选择器只读写 YYYY-MM-DD，组件外不需要了解 reka-ui 的 DateValue；id、aria-* 原样传给触发按钮
defineOptions({ name: 'FormDatePicker', inheritAttrs: false })

/** 表单只传日期文本，组件内部负责日历值转换 */
const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  disabled: false,
  variant: 'default',
})

const emit = defineEmits<{
  /** 标准日期文本，清空时为空字符串 */
  'update:modelValue': [value: string]
}>()

interface Props {
  /** 当前日期的字符串值，清空时为空 */
  modelValue?: Nullable<string>
  /** 尚未选择日期时的占位文案 */
  placeholder?: string
  /** 是否禁止打开和修改日期 */
  disabled?: boolean
  /** default 独立描边；group 嵌进 InputGroup，不再画第二层盒子 */
  variant?: 'default' | 'group'
}

/** 未选择日期时显示的提示 */
const placeholder = useFieldPlaceholder('select', props)

/** 控制日历弹层的打开状态 */
const { state: open, setFalse: closePicker, setValue: setPickerOpen } = useBoolean()

/** 将外部日期文本解析为日历可用的日期值 */
const selectedDate = computed(() => parseCalendarDate(props.modelValue))

/** 已选日期优先，空值显示调用方提示或默认提示 */
const displayValue = computed(() =>
  selectedDate.value
    ? formatCalendarDate(selectedDate.value)
    : placeholder.value,
)

/**
 * 提交标准日期字符串；清空日历时同步清空表单值
 * @param value 日历选中的日期，undefined 表示清空
 */
function handleDateUpdate(value: DateValue | undefined) {
  emit('update:modelValue', value
    ? formatCalendarDate(value)
    : '')
  closePicker()
}
</script>

<template>
  <Popover :open="open" @update:open="setPickerOpen">
    <PopoverTrigger as-child>
      <FormPickerTrigger
        v-bind="$attrs"
        :label="displayValue"
        :empty="selectedDate == null"
        :variant="props.variant"
        :disabled="props.disabled"
      />
    </PopoverTrigger>
    <PopoverContent class="w-auto p-0" align="start">
      <FormCalendar :model-value="selectedDate" @update:model-value="handleDateUpdate" />
    </PopoverContent>
  </Popover>
</template>
