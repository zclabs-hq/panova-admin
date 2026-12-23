import type { PlatformDashboardOverviewResult } from '@panova/framework/service/api'
import { fetchPlatformDashboardOverview } from '@panova/framework/service/api'
import { useQuery } from '@tanstack/vue-query'

/** 平台工作台系统级概览查询缓存键 */
export const PLATFORM_DASHBOARD_OVERVIEW_QUERY_KEY = ['platform-dashboard-overview']

/**
 * 读取平台工作台概览，多张平台卡片共用同一份查询缓存
 *
 * @returns 平台概览 TanStack Query 结果
 */
export function usePlatformDashboardOverview() {
  return useQuery<PlatformDashboardOverviewResult>({
    queryKey: PLATFORM_DASHBOARD_OVERVIEW_QUERY_KEY,
    queryFn: ({ signal }) => fetchPlatformDashboardOverview(signal),
    staleTime: 30_000,
  })
}
