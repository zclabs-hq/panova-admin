<script setup lang="ts">
import type { DateValue } from 'reka-ui/date'
import { getLocalTimeZone, today } from '@internationalized/date'
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import {
  CalendarCell,
  CalendarCellTrigger,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHead,
  CalendarGridRow,
  CalendarHeadCell,
  CalendarHeader,
  CalendarNext,
  CalendarPrev,
  CalendarRoot,
} from 'reka-ui'
import { shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import FormCalendarHeading from './FormCalendarHeading.vue'

// 日历选择面板，给日期选择器用的月份网格
defineOptions({ name: 'FormCalendar' })

const props = withDefaults(defineProps<{
  /** 当前选中的日历日期，未选择时为空 */
  modelValue?: DateValue
}>(), {
  modelValue: undefined,
})

const emit = defineEmits<{
  /** 当前选中日期，清空时为 undefined */
  'update:modelValue': [value: DateValue | undefined]
}>()

const { locale, t } = useI18n()

/** 用 shallowRef 保存日期对象，ref 会解包类实例导致类型对不上 */
const placeholder = shallowRef<DateValue>(props.modelValue ?? today(getLocalTimeZone()))

watch(() => props.modelValue, (value) => {
  if (value != null) {
    placeholder.value = value
  }
})
</script>

<template>
  <CalendarRoot
    v-slot="{ weekDays, grid }"
    v-model:placeholder="placeholder"
    :model-value="props.modelValue"
    :initial-focus="true"
    :locale="locale"
    @update:model-value="value => emit('update:modelValue', value)"
  >
    <div class="col gap-tight p-base">
      <CalendarHeader class="row-between">
        <CalendarPrev as-child>
          <ActionIconButton :label="t('form.previousMonth')" :tight="false">
            <ChevronLeft aria-hidden="true" />
          </ActionIconButton>
        </CalendarPrev>
        <FormCalendarHeading v-model="placeholder" />
        <CalendarNext as-child>
          <ActionIconButton :label="t('form.nextMonth')" :tight="false">
            <ChevronRight aria-hidden="true" />
          </ActionIconButton>
        </CalendarNext>
      </CalendarHeader>

      <CalendarGrid
        v-for="month in grid"
        :key="month.value.toString()"
        class="w-full border-collapse"
      >
        <CalendarGridHead>
          <CalendarGridRow class="flex">
            <CalendarHeadCell
              v-for="day in weekDays"
              :key="day"
              class="row-center size-control-spacious rounded-md text-xs font-normal text-muted-foreground"
            >
              {{ day }}
            </CalendarHeadCell>
          </CalendarGridRow>
        </CalendarGridHead>
        <CalendarGridBody>
          <CalendarGridRow
            v-for="(weekDates, index) in month.rows"
            :key="`${month.value}-${index}`"
            class="mt-1 flex w-full"
          >
            <CalendarCell
              v-for="weekDate in weekDates"
              :key="weekDate.toString()"
              :date="weekDate"
              class="relative size-control-spacious p-0 text-center text-sm"
            >
              <CalendarCellTrigger
                :day="weekDate"
                :month="month.value"
                class="row-center size-control-spacious rounded-md text-sm transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-[2px] focus-visible:ring-ring/50 focus-visible:outline-none data-disabled:pointer-events-none data-disabled:text-muted-foreground data-disabled:opacity-50 data-outside-view:text-muted-foreground data-outside-view:opacity-50 data-selected:bg-primary data-selected:text-primary-foreground data-today:bg-accent data-today:text-accent-foreground data-selected:data-today:bg-primary data-unavailable:text-destructive"
              />
            </CalendarCell>
          </CalendarGridRow>
        </CalendarGridBody>
      </CalendarGrid>
    </div>
  </CalendarRoot>
</template>
