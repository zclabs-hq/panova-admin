import type { LocalDateRange } from '@panova/framework/lib/dayjs'
import type { JobChartResult, JobOverviewResult } from '#/service/api'
import { dayjs, DEFAULT_DATE_FORMAT } from '@panova/framework/lib/dayjs'
import { BUSINESS_DATE_ZONE } from '@panova/framework/lib/time-zone'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed, onMounted, shallowRef } from 'vue'
import { fetchJobChart, fetchJobOverview } from '#/service/api'

/** 查询任务统计和每日执行趋势，查询范围使用业务日界的日期 */
export function useJobOverview() {
  // 按业务日界确定今天，用于计算默认的最近七天
  const today = dayjs().tz(BUSINESS_DATE_ZONE)

  /** 用户当前确认的查询范围 */
  const range = shallowRef<LocalDateRange>({
    start: today.subtract(6, 'day').format(DEFAULT_DATE_FORMAT),
    end: today.format(DEFAULT_DATE_FORMAT),
  })

  /** 成功读取的任务与执行统计 */
  const overview = shallowRef<JobOverviewResult | null>(null)

  /** 成功读取的每日执行趋势 */
  const chart = shallowRef<JobChartResult | null>(null)

  /** 查询中的状态 */
  const { state: loading, setTrue: startLoading, setFalse: stopLoading } = useBoolean(true)

  /** 最近一次查询是否失败 */
  const { state: hasError, setTrue: markError, setFalse: clearError } = useBoolean()

  /** 每日运行、成功和失败数量按同一日期组合 */
  const daily = computed(() => chart.value?.triggerDayList.map((date, index) => ({
    date,
    running: chart.value?.triggerDayCountRunningList[index] ?? 0,
    success: chart.value?.triggerDayCountSucList[index] ?? 0,
    failure: chart.value?.triggerDayCountFailList[index] ?? 0,
  })) ?? [])

  /**
   * 保留选择器确认的完整日期范围
   * @param value 选择器返回的日期范围，清空时不改变当前条件
   */
  function handleRangeChange(value: LocalDateRange | undefined) {
    if (value?.start && value.end)
      range.value = value
  }

  /** 同时刷新统计和趋势；失败时清空旧结果并展示错误状态 */
  async function refresh() {
    startLoading()
    clearError()
    try {
      // 查询范围包含起止日期的全天，按接口要求提交不带时区偏移的日期时间
      const [summary, trend] = await Promise.all([
        fetchJobOverview(),
        fetchJobChart(`${range.value.start} 00:00:00`, `${range.value.end} 23:59:59`),
      ])

      overview.value = summary
      chart.value = trend
    }
    catch (error) {
      overview.value = null
      chart.value = null
      markError()
      toastRequestError(error)
    }
    finally {
      stopLoading()
    }
  }

  onMounted(() => {
    void refresh()
  })

  return {
    overview,
    chart,
    daily,
    range,
    loading,
    hasError,
    handleRangeChange,
    refresh,
  }
}

export type UseJobOverviewReturn = ReturnType<typeof useJobOverview>
