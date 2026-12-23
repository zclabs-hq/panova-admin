import type { FetchRequestContext } from '@panova/framework/service/types'
import type { MonitorOverviewResult, MonitorTrendQueryParams, MonitorTrendResult } from './monitor.types'
import { http } from '@panova/framework/service/request'

/**
 * 读取全部在线实例的监控概览
 *
 * @param context 可选请求上下文，包含取消信号
 * @returns 系统监控概览
 */
export function fetchMonitorOverview(context?: FetchRequestContext) {
  return http.get<MonitorOverviewResult>('/sys/monitor/overview', undefined, { signal: context?.signal })
}

/**
 * 读取单个实例近 1h / 6h / 24h 的历史趋势采样点
 *
 * @param params 实例标识与时间范围
 * @param context 可选请求上下文，包含取消信号
 * @returns 实例历史趋势结果
 */
export function fetchMonitorTrends(params?: MonitorTrendQueryParams, context?: FetchRequestContext) {
  return http.get<MonitorTrendResult>('/sys/monitor/trends', params, { signal: context?.signal })
}
