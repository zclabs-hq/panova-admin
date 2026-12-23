import type { LocalDateRange } from '@panova/framework/lib/dayjs'
import type { LogSearchParams } from '@panova/framework/service/api'
import type { Ref } from 'vue'
import type { LogRouteFilters } from './useLogNavigation'
import { shallowRef } from 'vue'
import { toLocalTimeRange, toRecordedAt } from '../shared'

/** 基础筛选用到的表格能力 */
export interface LogSearchTable<P extends LogSearchParams> {
  /** 编辑中、尚未提交的查询条件 */
  searchParams: Ref<P>
  /** 合并条件后查询 */
  updateSearchParams: (patch: Partial<P>) => Promise<void>
  /** 恢复默认条件后查询 */
  reset: () => Promise<void>
}

/** 日志页基础筛选的配置 */
export interface UseLogSearchOptions<P extends LogSearchParams> {
  /** 页面的服务端表格；异常日志页传入同时作用于两种视图的组合 */
  table: LogSearchTable<P>
  /** 首次进入时地址栏带来的关联条件 */
  initialFilters: LogRouteFilters
  /** 按关联条件生成完整的查询条件，不传时为默认条件 */
  createSearchParams: (filters?: LogRouteFilters) => P
}

/**
 * 日志页的基础筛选：条件草稿、时间范围草稿、查询、重置，以及应用关联跳转带来的条件
 *
 * @param options 页面表格、首次进入的关联条件和查询条件的生成方式
 * @returns 条件与时间范围草稿，以及查询、重置、应用关联条件的方法
 */
export function useLogSearch<P extends LogSearchParams>(options: UseLogSearchOptions<P>) {
  const { table, createSearchParams } = options

  /** 选择器确认、尚未提交的时间范围；未选择时由后端按近 7 天查询 */
  const timeRange = shallowRef<LocalDateRange | undefined>(toLocalTimeRange(options.initialFilters))

  /**
   * 更新尚未提交的时间范围
   * @param value 选择器确认的范围，清空时为 undefined
   */
  function setTimeRange(value?: LocalDateRange) {
    timeRange.value = value
  }

  /**
   * 修改尚未提交的查询条件，点击查询后才生效
   * @param patch 有变化的条件
   */
  function updateSearchDraft(patch: Partial<P>) {
    table.searchParams.value = {
      ...table.searchParams.value,
      ...patch,
    }
  }

  /** 提交当前条件，时间范围换成接口的 recordedAt */
  async function handleSearch() {
    await table.updateSearchParams({
      ...table.searchParams.value,
      recordedAt: toRecordedAt(timeRange.value),
    })
  }

  /** 清空条件并按默认的近 7 天查询 */
  async function handleReset() {
    timeRange.value = undefined
    await table.reset()
  }

  /**
   * 用关联跳转带来的条件覆盖全部查询条件并查询
   * @param filters 地址栏中的关联条件
   */
  async function applyRouteFilters(filters: LogRouteFilters) {
    timeRange.value = toLocalTimeRange(filters)
    await table.updateSearchParams(createSearchParams(filters))
  }

  return {
    searchParams: table.searchParams,
    timeRange,
    setTimeRange,
    updateSearchDraft,
    handleSearch,
    handleReset,
    applyRouteFilters,
  }
}
