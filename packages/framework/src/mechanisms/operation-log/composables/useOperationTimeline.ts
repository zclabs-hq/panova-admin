import type { LocalDateRange } from '@panova/framework/lib/dayjs'
import type { InstantRange, OperationHistoryResult } from '@panova/framework/service/api'
import type { PageResult } from '@panova/framework/service/types'
import type { MaybeRefOrGetter } from 'vue'
import type { OperationLogQueries } from '../definition'
import type { OperationLogFilter } from '../shared/timeline'
import { LOG_RANGE_MAX_DAYS } from '@panova/framework/constants'
import { DATETIME_PICKER_FORMAT, dayjs, toBusinessDateTime, toInstantString } from '@panova/framework/lib/dayjs'
import { useInfiniteQuery } from '@tanstack/vue-query'
import { computed, shallowRef, toValue } from 'vue'
import { operationTypesOf, withoutSystemFields } from '../shared/timeline'
import { operationLogKeys } from './utils/operation-log-keys'

/** 每次加载的操作条数 */
const TIMELINE_PAGE_SIZE = 20

/** 时间线查询的输入 */
export interface OperationTimelineOptions {
  /** 页面声明中的读取接口 */
  queries: OperationLogQueries
  /** 单据 ID，为空时不请求 */
  id: MaybeRefOrGetter<Nullable<string>>
  /** 是否允许请求，例如抽屉打开时 */
  enabled: MaybeRefOrGetter<boolean>
}

/**
 * 默认时间范围：截至当前时刻、长度为日志查询上限的天数
 *
 * @returns 半开时间范围
 */
function defaultRange(): InstantRange {
  const now = dayjs()

  return [
    now.subtract(LOG_RANGE_MAX_DAYS, 'day').toISOString(),
    now.toISOString(),
  ]
}

/**
 * 单据操作记录的时间线：时间范围、类型筛选和逐页加载，抽屉和完整日志页共用
 *
 * @param options 读取接口、单据 ID 和启用条件
 * @returns 筛选状态、已加载的操作和加载方法
 */
export function useOperationTimeline(options: OperationTimelineOptions) {
  /** 当前类型筛选 */
  const filter = shallowRef<OperationLogFilter>('all')

  /** 当前提交的时间范围 */
  const range = shallowRef<InstantRange>(defaultRange())

  /** 是否由用户选过时间范围；没选过时用默认时间范围，重新打开时更新到当前时刻 */
  const customRange = shallowRef(false)

  /** 逐页加载的操作记录，筛选或单据变化时从第一页重新加载 */
  const query = useInfiniteQuery({
    queryKey: computed(() => operationLogKeys.timeline(options.queries, toValue(options.id), filter.value, range.value)),
    enabled: computed(() => toValue(options.enabled) && !!toValue(options.id)),
    initialPageParam: 1,
    queryFn: async ({ pageParam, signal }) => {
      const page = await options.queries.fetch(String(toValue(options.id)), {
        pageNo: pageParam,
        pageSize: TIMELINE_PAGE_SIZE,
        recordedAt: range.value,
        operationTypes: operationTypesOf(filter.value),
      }, { signal })

      return {
        ...page,
        data: page.data.map(withoutSystemFields),
      }
    },
    getNextPageParam: (last: PageResult<OperationHistoryResult>) => last.pageNo < last.totalPages
      ? last.pageNo + 1
      : undefined,
  })

  /** 已加载的全部操作，保持接口的倒序，已去掉系统写入的字段 */
  const items = computed<OperationHistoryResult[]>(() => query.data.value?.pages.flatMap(page => page.data) ?? [])

  /** 当前筛选下的总条数，取第一页返回的总数 */
  const total = computed(() => query.data.value?.pages[0]?.total ?? 0)

  /** 时间筛选器使用当前用户时区展示已提交的范围 */
  const localRange = computed<LocalDateRange>(() => ({
    start: toBusinessDateTime(range.value[0], DATETIME_PICKER_FORMAT),
    end: toBusinessDateTime(range.value[1], DATETIME_PICKER_FORMAT),
  }))

  /**
   * 应用用户选择的本地时间范围；缺少端点或没有变化时不提交
   *
   * @param value 选择的本地时间范围
   */
  function setLocalRange(value: LocalDateRange | undefined) {
    if (!value?.start || !value.end || (value.start === localRange.value.start && value.end === localRange.value.end))
      return
    range.value = [
      toInstantString(value.start),
      toInstantString(value.end),
    ]
    customRange.value = true
  }

  /**
   * 把默认时间范围更新到当前时刻，抽屉重新打开或页签切回时调用；用户选过的时间范围不变
   */
  function refreshRange() {
    if (!customRange.value)
      range.value = defaultRange()
  }

  /**
   * 切换类型筛选
   *
   * @param value 新的筛选
   */
  function setFilter(value: OperationLogFilter) {
    filter.value = value
  }

  /**
   * 恢复默认筛选和默认时间范围，换单据时调用
   */
  function reset() {
    filter.value = 'all'
    customRange.value = false
    range.value = defaultRange()
  }

  /**
   * 加载下一页
   */
  function loadMore() {
    if (query.hasNextPage.value && !query.isFetchingNextPage.value)
      void query.fetchNextPage()
  }

  return {
    filter,
    range,
    localRange,
    query,
    items,
    total,
    setFilter,
    setLocalRange,
    refreshRange,
    reset,
    loadMore,
  }
}

export type OperationTimeline = ReturnType<typeof useOperationTimeline>
