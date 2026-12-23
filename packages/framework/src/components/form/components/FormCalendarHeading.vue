<script setup lang="ts">
import type { DateValue } from 'reka-ui/date'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@panova/ui/components/ui/select'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

/** 年或月下拉的一个候选项 */
interface HeadingOption {
  value: string
  label: string
}

/** 标题里的年份或月份下拉 */
interface HeadingPart {
  key: 'year' | 'month'
  ariaLabel: string
  value: string
  options: HeadingOption[]
}

// 日历标题显示年份和月份，两个选择器不单独显示边框
defineOptions({ name: 'FormCalendarHeading' })

const props = defineProps<{
  /** 当前日历标题对应的年月 */
  modelValue: DateValue
}>()

const emit = defineEmits<{
  /** 更新后的年月，保留原日期对象的其他部分 */
  'update:modelValue': [value: DateValue]
}>()

const { locale, t } = useI18n()

/** 1 到 12 月，名称按当前语言 */
const monthOptions = computed(() => Array.from({ length: 12 }, (_, index) => ({
  value: String(index + 1),
  label: new Date(2000, index, 1).toLocaleString(locale.value, { month: 'long' }),
})))

/** 当前标题年份前后各十年 */
const yearOptions = computed(() => Array.from({ length: 21 }, (_, index) => {
  const year = props.modelValue.year - 10 + index

  return {
    value: String(year),
    label: new Date(year, 0, 1).toLocaleString(locale.value, { year: 'numeric' }),
  }
}))

/** 年份在前、月份在后的两个下拉 */
const parts = computed((): HeadingPart[] => [
  {
    key: 'year',
    ariaLabel: t('fields.year'),
    value: String(props.modelValue.year),
    options: yearOptions.value,
  },
  {
    key: 'month',
    ariaLabel: t('fields.month'),
    value: String(props.modelValue.month),
    options: monthOptions.value,
  },
])

/**
 * 改年份或月份，候选值都来自上面生成的选项
 * @param key 改的是年还是月
 * @param value 下拉框返回的选项值
 */
function handleChange(key: HeadingPart['key'], value: unknown) {
  const next = Number(value)

  emit('update:modelValue', key === 'year'
    ? props.modelValue.set({ year: next })
    : props.modelValue.set({ month: next }))
}
</script>

<template>
  <div class="row-center">
    <Select
      v-for="part in parts"
      :key="part.key"
      :model-value="part.value"
      @update:model-value="value => handleChange(part.key, value)"
    >
      <SelectTrigger
        :aria-label="part.ariaLabel"
        size="sm"
        class="w-auto border-0 bg-transparent px-1 py-0 text-sm font-medium hover:bg-transparent data-[size=sm]:h-auto dark:bg-transparent dark:hover:bg-transparent [&_svg]:hidden"
      >
        <SelectValue>
          {{ part.options.find(option => option.value === part.value)?.label }}
        </SelectValue>
      </SelectTrigger>
      <SelectContent class="max-h-[min(18rem,var(--reka-select-content-available-height))]" :collision-padding="8">
        <SelectGroup class="option-list">
          <SelectItem
            v-for="option in part.options"
            :key="option.value"
            :value="option.value"
            class="min-h-control shrink-0 select-option-state"
          >
            {{ option.label }}
          </SelectItem>
        </SelectGroup>
      </SelectContent>
    </Select>
  </div>
</template>
