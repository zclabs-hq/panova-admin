<script setup lang="ts">
import type { LocalDateRange, LocalDateRangeKind, LocalDateRangePreset } from '@panova/framework/lib/dayjs'
import type { DateValue } from 'reka-ui/date'
import type { HTMLAttributes } from 'vue'
import type { CalendarDateRange, CalendarTimeParts } from '../utils/date-value'
import { ChevronRight } from '@lucide/vue'
import {
  createPresetLocalDateRange,
  dayjs,
  isQuarterReached,
  LOCAL_DATE_RANGE_QUARTER_PRESETS,
  toQuarterNumber,
} from '@panova/framework/lib/dayjs'
import { ClearableControl } from '@panova/ui/components/ui-ext/clearable'
import { HoverDropdownMenu } from '@panova/ui/components/ui-ext/hover-dropdown-menu'
import { Button } from '@panova/ui/components/ui/button'
import { DropdownMenuItem } from '@panova/ui/components/ui/dropdown-menu'
import { Popover, PopoverContent, PopoverTrigger } from '@panova/ui/components/ui/popover'
import { Separator } from '@panova/ui/components/ui/separator'
import { useFieldPlaceholder } from '@panova/ui/composables/useFieldPlaceholder'
import { cn } from '@panova/ui/lib/cn'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { DEFAULT_RANGE_END_TIME, DEFAULT_RANGE_START_TIME, formatCalendarDate, parseCalendarDate, parseTimeParts } from '../utils/date-value'
import FormPickerTrigger from './FormPickerTrigger.vue'
import FormRangeCalendar from './FormRangeCalendar.vue'
import FormTimeSelect from './FormTimeSelect.vue'

/** 侧栏里的一个快捷项 */
interface DateRangeShortcut {
  key: LocalDateRangePreset
  label: string
  /** 今年还没到的季度不能选 */
  disabled: boolean
}

/** 侧栏里按周期归类的一组快捷项 */
interface DateRangeShortcutGroup {
  key: string
  labelKey: string
  presets: readonly LocalDateRangePreset[]
}

// 表单日期范围选择器，起止日期选齐后立即提交；日期模式随即关闭，日期时间模式先填入当天 00:00 至 23:59 并保持打开，方便接着调整时分
defineOptions({ name: 'FormDateRangePicker', inheritAttrs: false })

const props = withDefaults(defineProps<{
  /** 已确认并回显在触发器中的日期范围 */
  modelValue?: LocalDateRange | null
  /** DATE 只提交日期，DATETIME 同时提交小时和分钟 */
  valueKind?: LocalDateRangeKind
  /** 限定业务可用的快捷范围；未传时展示全部 */
  presetKeys?: LocalDateRangePreset[]
  /** 未选择日期时的触发器文案 */
  placeholder?: string
  /** 禁用触发器和清除动作 */
  disabled?: boolean
  /** 已选择范围时是否展示清除按钮 */
  clearable?: boolean
  /** default 独立描边；group 嵌进 InputGroup，不再画第二层盒子 */
  variant?: 'default' | 'group'
  /** 追加到外层容器的样式类 */
  class?: HTMLAttributes['class']
}>(), {
  modelValue: undefined,
  valueKind: 'DATE',
  disabled: false,
  clearable: true,
  variant: 'default',
})

/** 只回传完整范围或清空状态，半个区间留在组件内 */
const emit = defineEmits<{
  /** 本次选定的起止日期，undefined 表示清空 */
  'update:modelValue': [value: LocalDateRange | undefined]
}>()

/** 今天、昨天直接平铺在侧栏 */
const DAY_PRESETS: readonly LocalDateRangePreset[] = Object.freeze(['today', 'yesterday'])

/** 其余快捷项按周期归类，悬停分组时在侧边展开 */
const PRESET_GROUPS: readonly DateRangeShortcutGroup[] = Object.freeze([
  {
    key: 'recent',
    labelKey: 'advancedFilter.dateRangeRecent',
    presets: [
      'last7Days',
      'last14Days',
      'last30Days',
      'last90Days',
    ],
  },
  {
    key: 'week',
    labelKey: 'advancedFilter.dateRangeWeek',
    presets: ['thisWeek', 'lastWeek'],
  },
  {
    key: 'month',
    labelKey: 'advancedFilter.dateRangeMonth',
    presets: ['thisMonth', 'lastMonth'],
  },
  {
    key: 'quarter',
    labelKey: 'advancedFilter.dateRangeQuarter',
    presets: ['thisQuarter', 'lastQuarter', ...LOCAL_DATE_RANGE_QUARTER_PRESETS],
  },
  {
    key: 'year',
    labelKey: 'advancedFilter.dateRangeYear',
    presets: ['thisYear', 'lastYear'],
  },
])

/** 快捷项的文案 key；第 1～4 季度显示时前面再加上当年年份 */
const PRESET_LABEL_KEYS: Readonly<Record<LocalDateRangePreset, string>> = Object.freeze({
  today: 'advancedFilter.dateRangeToday',
  yesterday: 'advancedFilter.dateRangeYesterday',
  thisWeek: 'advancedFilter.dateRangeThisWeek',
  lastWeek: 'advancedFilter.dateRangeLastWeek',
  last7Days: 'advancedFilter.recentSevenDays',
  last14Days: 'advancedFilter.recentFourteenDays',
  last30Days: 'advancedFilter.recentThirtyDays',
  last90Days: 'advancedFilter.recentNinetyDays',
  thisMonth: 'advancedFilter.dateRangeThisMonth',
  lastMonth: 'advancedFilter.dateRangeLastMonth',
  thisQuarter: 'advancedFilter.dateRangeThisQuarter',
  lastQuarter: 'advancedFilter.dateRangeLastQuarter',
  quarter1: 'advancedFilter.dateRangeQuarter1',
  quarter2: 'advancedFilter.dateRangeQuarter2',
  quarter3: 'advancedFilter.dateRangeQuarter3',
  quarter4: 'advancedFilter.dateRangeQuarter4',
  thisYear: 'advancedFilter.dateRangeThisYear',
  lastYear: 'advancedFilter.dateRangeLastYear',
})

const { t } = useI18n()

/** 起止日期均为空时显示的提示 */
const placeholder = useFieldPlaceholder('select', props)

/** 弹层开关；选快捷项、日期模式选齐日期或清除时关闭 */
const { state: open, setFalse: closePicker, setValue: setPickerOpen } = useBoolean()

/** 弹层打开时固定当前时间，季度标签和可选状态不随编辑过程变化 */
const presetNow = shallowRef(dayjs())

/** 当前展开的快捷项分组，同一时刻只展开一个 */
const openPresetGroup = shallowRef<string | null>(null)

/** 日历上正在选的起止日期，可能只有起点；起止选齐后立即提交 */
const pendingRange = shallowRef<CalendarDateRange>({ start: undefined, end: undefined })

/** 起止日期已选齐，可以调整时分 */
const rangeComplete = computed(() => pendingRange.value.start != null && pendingRange.value.end != null)

/** 起点时分；还没选齐日期时显示默认的 00:00 */
const startTime = computed(() => rangeComplete.value
  ? parseTimeParts(props.modelValue?.start)
  : DEFAULT_RANGE_START_TIME)

/** 终点时分；还没选齐日期时显示默认的 23:59 */
const endTime = computed(() => rangeComplete.value
  ? parseTimeParts(props.modelValue?.end)
  : DEFAULT_RANGE_END_TIME)

/** 触发器上的起点文本 */
const startText = computed(() => formatDisplay(props.modelValue?.start))

/** 触发器上的终点文本 */
const endText = computed(() => formatDisplay(props.modelValue?.end))

/** 已有起点或终点时才算有值 */
const hasValue = computed(() => startText.value !== '' || endText.value !== '')

/** 允许清除、未禁用且已有值时显示清除按钮 */
const showClear = computed(() => props.clearable && !props.disabled && hasValue.value)

/** 触发器显示文本：外部可能只传了一端，另一端显示省略号 */
const displayValue = computed(() => {
  if (!hasValue.value) {
    return placeholder.value
  }
  return `${startText.value || '…'} ${t('advancedFilter.rangeSeparator')} ${endText.value || '…'}`
})

/** 平铺在侧栏顶部的快捷项 */
const dayShortcuts = computed(() => DAY_PRESETS.filter(isPresetAllowed).map(toShortcut))

/** 按周期归类的快捷项，过滤后为空的分组不展示 */
const shortcutGroups = computed(() => PRESET_GROUPS
  .map(group => ({
    key: group.key,
    label: t(group.labelKey),
    presets: group.presets.filter(isPresetAllowed).map(toShortcut),
  }))
  .filter(group => group.presets.length > 0))

/**
 * 业务通过 presetKeys 限定可用快捷项，未传时全部可用
 * @param key 快捷项
 */
function isPresetAllowed(key: LocalDateRangePreset) {
  return props.presetKeys == null || props.presetKeys.includes(key)
}

/**
 * 生成侧栏展示用的快捷项，季度项带上年份并标出今年还没到的季度
 * @param key 快捷项
 */
function toShortcut(key: LocalDateRangePreset): DateRangeShortcut {
  const quarter = toQuarterNumber(key)

  return {
    key,
    label: quarter == null
      ? t(PRESET_LABEL_KEYS[key])
      : `${presetNow.value.year()} ${t(PRESET_LABEL_KEYS[key])}`,
    disabled: quarter != null && !isQuarterReached(quarter, presetNow.value),
  }
}

/**
 * 按值类型生成触发器文本，日期时间只显示到分钟
 * @param value 日期或日期时间文本
 */
function formatDisplay(value?: string) {
  const date = parseCalendarDate(value)

  if (date == null) {
    return ''
  }
  if (props.valueKind === 'DATE') {
    return formatCalendarDate(date)
  }

  const { hour, minute } = parseTimeParts(value)

  return `${formatCalendarDate(date)} ${hour}:${minute}`
}

/**
 * 按值类型拼出协议值，DATE 忽略时分
 * @param date 日历日期
 * @param time 这一端的时分
 */
function toValue(date: DateValue, time: Readonly<CalendarTimeParts>) {
  return props.valueKind === 'DATETIME'
    ? `${formatCalendarDate(date)}T${time.hour}:${time.minute}`
    : formatCalendarDate(date)
}

/**
 * 提交一个完整范围
 * @param startDate 起点日期
 * @param endDate 终点日期
 * @param startParts 起点时分
 * @param endParts 终点时分
 */
function emitRange(startDate: DateValue, endDate: DateValue, startParts: Readonly<CalendarTimeParts>, endParts: Readonly<CalendarTimeParts>) {
  emit('update:modelValue', {
    start: toValue(startDate, startParts),
    end: toValue(endDate, endParts),
  })
}

/**
 * 打开时从已提交的值恢复日历，上次没选完的半个区间不保留
 * @param next 弹层目标打开状态
 */
function handleOpenChange(next: boolean) {
  openPresetGroup.value = null
  if (next) {
    presetNow.value = dayjs()
    pendingRange.value = {
      start: parseCalendarDate(props.modelValue?.start),
      end: parseCalendarDate(props.modelValue?.end),
    }
  }
  setPickerOpen(next)
}

/**
 * 起止日期选齐后按当天 00:00 至 23:59 提交；日期时间模式还要调时分，不关闭弹层
 * @param value 日历返回的起止日期，可能只有起点
 */
function handleRangeUpdate(value: CalendarDateRange) {
  pendingRange.value = value

  const { start, end } = value

  if (start == null || end == null) {
    return
  }

  emitRange(start, end, DEFAULT_RANGE_START_TIME, DEFAULT_RANGE_END_TIME)

  if (props.valueKind === 'DATE') {
    closePicker()
  }
}

/**
 * 改一端的时分并立即提交，另一端沿用当前值
 * @param side 改的是起点还是终点
 * @param time 这一端的新时分
 */
function handleTimeUpdate(side: 'start' | 'end', time: CalendarTimeParts) {
  const { start, end } = pendingRange.value

  if (start == null || end == null) {
    return
  }

  emitRange(
    start,
    end,
    side === 'start'
      ? time
      : startTime.value,
    side === 'end'
      ? time
      : endTime.value,
  )
}

/**
 * 快捷项同时决定日期和时分，提交后关闭弹层
 * @param preset 选中的快捷项
 */
function handlePreset(preset: LocalDateRangePreset) {
  const range = createPresetLocalDateRange(props.valueKind, preset)

  if (range == null) {
    return
  }

  emit('update:modelValue', range)
  closePicker()
}

/**
 * 同一时刻只展开一个分组，避免指针横移时面板叠在一起
 * @param key 快捷项分组
 * @param value 是否展开
 */
function handlePresetGroupOpen(key: string, value: boolean) {
  if (value) {
    openPresetGroup.value = key
  }
  else if (openPresetGroup.value === key) {
    openPresetGroup.value = null
  }
}

/** 清空已选范围并收起弹层 */
function handleClear() {
  emit('update:modelValue', undefined)
  closePicker()
}
</script>

<template>
  <Popover :open="open" @update:open="handleOpenChange">
    <ClearableControl
      :clearable="showClear"
      :disabled="props.disabled"
      :class="cn('h-control', props.variant === 'group' ? 'min-w-0 flex-1' : 'w-full', props.class)"
      @clear="handleClear"
    >
      <PopoverTrigger as-child>
        <FormPickerTrigger
          v-bind="$attrs"
          :label="displayValue"
          :empty="!hasValue"
          :variant="props.variant"
          :disabled="props.disabled"
        />
      </PopoverTrigger>
    </ClearableControl>
    <PopoverContent
      class="max-h-(--reka-popover-content-available-height) w-auto max-w-viewport-base overflow-auto p-0"
      align="start"
      :collision-padding="8"
    >
      <div class="flex items-stretch">
        <div v-if="dayShortcuts.length || shortcutGroups.length" class="col w-32 shrink-0 gap-0.5 border-r p-tight sm:w-36">
          <span class="px-tight text-caption-muted">
            {{ t('advancedFilter.quickDateRange') }}
          </span>
          <Button
            v-for="preset in dayShortcuts"
            :key="preset.key"
            type="button"
            variant="ghost"
            size="sm"
            class="h-control min-w-0 justify-start px-tight font-normal"
            @click="handlePreset(preset.key)"
          >
            {{ preset.label }}
          </Button>
          <HoverDropdownMenu
            v-for="group in shortcutGroups"
            :key="group.key"
            :open="openPresetGroup === group.key"
            side="right"
            align="start"
            class="w-44"
            @update:open="value => handlePresetGroupOpen(group.key, value)"
          >
            <template #trigger>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                class="h-control w-full justify-between px-tight font-normal has-[>svg]:px-tight"
              >
                <span>{{ group.label }}</span>
                <ChevronRight class="size-3.5 text-muted-foreground" aria-hidden="true" />
              </Button>
            </template>
            <DropdownMenuItem
              v-for="preset in group.presets"
              :key="preset.key"
              class="h-control cursor-pointer px-tight py-0"
              :disabled="preset.disabled"
              @select="handlePreset(preset.key)"
            >
              {{ preset.label }}
            </DropdownMenuItem>
          </HoverDropdownMenu>
        </div>
        <div class="col min-w-0">
          <FormRangeCalendar :model-value="pendingRange" @update:model-value="handleRangeUpdate" />
          <template v-if="props.valueKind === 'DATETIME'">
            <Separator />
            <div class="grid items-end gap-tight p-tight sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
              <div class="col min-w-0 gap-1">
                <span class="text-label-muted">
                  {{ t('advancedFilter.rangeStart') }}
                </span>
                <FormTimeSelect
                  :model-value="startTime"
                  :label="t('advancedFilter.rangeStart')"
                  :disabled="!rangeComplete"
                  @update:model-value="time => handleTimeUpdate('start', time)"
                />
              </div>

              <span class="hidden h-control text-muted-foreground sm:row-center">—</span>

              <div class="col min-w-0 gap-1">
                <span class="text-label-muted">
                  {{ t('advancedFilter.rangeEnd') }}
                </span>
                <FormTimeSelect
                  :model-value="endTime"
                  :label="t('advancedFilter.rangeEnd')"
                  :disabled="!rangeComplete"
                  @update:model-value="time => handleTimeUpdate('end', time)"
                />
              </div>
            </div>
          </template>
        </div>
      </div>
    </PopoverContent>
  </Popover>
</template>
