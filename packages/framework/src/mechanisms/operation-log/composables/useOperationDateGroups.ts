import type { OperationHistoryResult } from '@panova/framework/service/api'
import type { MaybeRefOrGetter } from 'vue'
import { formatDate } from '@panova/framework/lib/dayjs'
import { getActiveTimeZone } from '@panova/framework/lib/time-zone'
import { computed, toValue } from 'vue'
import { useI18n } from 'vue-i18n'
import { groupOperationsByDate } from '../shared/timeline'

/** 带星期的日期分组 */
export interface OperationDayGroup {
  /** 当前时区的日期，YYYY-MM-DD */
  date: string
  /** 当前语言的星期，如“周二” */
  weekday: string
  /** 当天的操作 */
  items: OperationHistoryResult[]
}

/**
 * 把操作按当前时区的日期分组，并补上星期；抽屉和完整日志页的列表共用
 *
 * @param items 已加载的操作
 * @returns 日期分组
 */
export function useOperationDateGroups(items: MaybeRefOrGetter<OperationHistoryResult[]>) {
  const { locale } = useI18n()

  /** 星期按当前语言和时区显示 */
  const weekdayFormat = computed(() => new Intl.DateTimeFormat(locale.value, {
    weekday: 'short',
    timeZone: getActiveTimeZone(),
  }))

  return computed<OperationDayGroup[]>(() => groupOperationsByDate(toValue(items), value => formatDate(value))
    .map(group => ({
      date: group.date,
      weekday: weekdayFormat.value.format(new Date(group.items[0].occurredAt)),
      items: group.items,
    })))
}
