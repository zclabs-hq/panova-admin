<script setup lang="ts">
import type { DateValue } from 'reka-ui/date'
import type { CalendarDateRange } from '../utils/date-value'
import { getLocalTimeZone, today } from '@internationalized/date'
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { useViewport } from '@panova/utils/composables/useViewport'
import {
  RangeCalendarCell,
  RangeCalendarCellTrigger,
  RangeCalendarGrid,
  RangeCalendarGridBody,
  RangeCalendarGridHead,
  RangeCalendarGridRow,
  RangeCalendarHeadCell,
  RangeCalendarNext,
  RangeCalendarPrev,
  RangeCalendarRoot,
} from 'reka-ui'
import { shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import FormCalendarHeading from './FormCalendarHeading.vue'

// 范围日历在窄屏显示单月，避免日期格和时间控件被挤压
defineOptions({ name: 'FormRangeCalendar' })

const props = withDefaults(defineProps<{
  /** 当前日历选择的起止日期 */
  modelValue?: CalendarDateRange
}>(), {
  modelValue: undefined,
})

const emit = defineEmits<{
  /** 当前起止日期，任一端尚未选择时允许 undefined */
  'update:modelValue': [value: CalendarDateRange]
}>()

const { locale, t } = useI18n()

/** 移动端只显示一月，其余并排显示两月 */
const { isMobile } = useViewport()

/** 首个可见月份从已选起点开始，否则从今天开始；用 shallowRef 保存日期对象，ref 会解包类实例导致类型对不上 */
const placeholder = shallowRef<DateValue>(props.modelValue?.start ?? today(getLocalTimeZone()))

watch(() => props.modelValue?.start, (value) => {
  if (value != null) {
    placeholder.value = value
  }
})

/**
 * 第二个月标题变化时回推一个月，使首月仍是范围起点
 * @param monthIndex 当前操作的是首月还是第二个月
 * @param value 标题选择器返回的新年月
 */
function handleMonthHeadingChange(monthIndex: number, value: DateValue) {
  placeholder.value = monthIndex === 0
    ? value
    : value.subtract({ months: 1 })
}
</script>

<template>
  <RangeCalendarRoot
    v-slot="{ weekDays, grid }"
    v-model:placeholder="placeholder"
    :model-value="props.modelValue"
    :locale="locale"
    :number-of-months="isMobile ? 1 : 2"
    paged-navigation
    :initial-focus="true"
    @update:model-value="value => emit('update:modelValue', value ?? { start: undefined, end: undefined })"
  >
    <div class="p-tight sm:p-base">
      <div class="flex items-start gap-loose">
        <div
          v-for="(month, monthIndex) in grid"
          :key="month.value.toString()"
          class="col gap-tight"
        >
          <div class="row-between">
            <RangeCalendarPrev v-if="monthIndex === 0" as-child>
              <ActionIconButton :label="t('form.previousMonth')" :tight="false">
                <ChevronLeft aria-hidden="true" />
              </ActionIconButton>
            </RangeCalendarPrev>
            <span v-else class="size-control shrink-0" />
            <FormCalendarHeading
              :model-value="month.value"
              @update:model-value="value => handleMonthHeadingChange(monthIndex, value)"
            />
            <RangeCalendarNext v-if="monthIndex === grid.length - 1" as-child>
              <ActionIconButton :label="t('form.nextMonth')" :tight="false">
                <ChevronRight aria-hidden="true" />
              </ActionIconButton>
            </RangeCalendarNext>
            <span v-else class="size-control shrink-0" />
          </div>
          <RangeCalendarGrid class="w-full border-collapse">
            <RangeCalendarGridHead>
              <RangeCalendarGridRow class="flex">
                <RangeCalendarHeadCell
                  v-for="day in weekDays"
                  :key="day"
                  class="row-center size-control-spacious rounded-md text-xs font-normal text-muted-foreground"
                >
                  {{ day }}
                </RangeCalendarHeadCell>
              </RangeCalendarGridRow>
            </RangeCalendarGridHead>
            <RangeCalendarGridBody>
              <RangeCalendarGridRow
                v-for="(weekDates, index) in month.rows"
                :key="`${month.value}-${index}`"
                class="mt-1 flex w-full"
              >
                <RangeCalendarCell
                  v-for="weekDate in weekDates"
                  :key="weekDate.toString()"
                  :date="weekDate"
                  class="relative size-control-spacious p-0 text-center text-sm"
                >
                  <RangeCalendarCellTrigger
                    :day="weekDate"
                    :month="month.value"
                    class="row-center size-control-spacious text-sm transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-[2px] focus-visible:ring-ring/50 focus-visible:outline-none data-disabled:pointer-events-none data-disabled:text-muted-foreground data-disabled:opacity-50 data-highlighted:bg-accent data-highlighted:text-accent-foreground data-outside-view:text-muted-foreground data-outside-view:opacity-50 data-selected:bg-accent data-selected:text-accent-foreground data-selection-end:rounded-r-md data-selection-end:bg-primary data-selection-end:text-primary-foreground data-selection-start:rounded-l-md data-selection-start:bg-primary data-selection-start:text-primary-foreground data-today:bg-accent data-today:text-accent-foreground data-unavailable:text-destructive"
                  />
                </RangeCalendarCell>
              </RangeCalendarGridRow>
            </RangeCalendarGridBody>
          </RangeCalendarGrid>
        </div>
      </div>
    </div>
  </RangeCalendarRoot>
</template>
