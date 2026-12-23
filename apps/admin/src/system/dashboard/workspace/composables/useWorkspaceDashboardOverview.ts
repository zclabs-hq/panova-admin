import type { WorkspaceDashboardOverviewResult } from '@panova/framework/service/api'
import { fetchWorkspaceDashboardOverview } from '@panova/framework/service/api'
import { useQuery } from '@tanstack/vue-query'

/** 租户工作台系统级概览查询缓存键 */
export const WORKSPACE_DASHBOARD_OVERVIEW_QUERY_KEY = ['workspace-dashboard-overview']

/**
 * 读取租户工作台概览，多张工作区卡片共用同一份查询缓存
 *
 * @returns 租户工作台概览 TanStack Query 结果
 */
export function useWorkspaceDashboardOverview() {
  return useQuery<WorkspaceDashboardOverviewResult>({
    queryKey: WORKSPACE_DASHBOARD_OVERVIEW_QUERY_KEY,
    queryFn: ({ signal }) => fetchWorkspaceDashboardOverview(signal),
    staleTime: 30_000,
  })
}
