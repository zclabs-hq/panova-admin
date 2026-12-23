import type {
  DashboardLayoutResult,
  DashboardLayoutSaveParams,
  PlatformDashboardOverviewResult,
  WorkspaceDashboardOverviewResult,
} from './dashboard.types'
import { http } from '../../request'

/**
 * 读取当前登录用户在当前工作区的个人工作台布局
 *
 * @param signal 可选取消信号
 * @returns 个人工作台布局结果
 */
export function fetchDashboardLayout(signal?: AbortSignal): Promise<DashboardLayoutResult> {
  return http.get<DashboardLayoutResult>('/sys/user/me/dashboard-layout', undefined, { signal })
}

/**
 * 保存当前登录用户在当前工作区的个人工作台布局
 *
 * @param params 工作区类型、卡片列表与版本号
 * @returns 已保存的工作台布局
 */
export function fetchSaveDashboardLayout(params: DashboardLayoutSaveParams): Promise<DashboardLayoutResult> {
  return http.put<DashboardLayoutResult>('/sys/user/me/dashboard-layout', params)
}

/**
 * 清空当前登录用户在当前工作区的自定义工作台布局，恢复默认布局
 *
 * @param version 当前布局版本号，未自定义时为 null
 * @returns 重置后的布局与新版本号
 */
export function fetchResetDashboardLayout(version: Nullable<number>): Promise<DashboardLayoutResult> {
  return http.delete<DashboardLayoutResult>('/sys/user/me/dashboard-layout', {
    data: { version },
  })
}

/**
 * 读取平台后台工作台概览
 *
 * @param signal 可选取消信号
 * @returns 平台工作台概览结果
 */
export function fetchPlatformDashboardOverview(signal?: AbortSignal): Promise<PlatformDashboardOverviewResult> {
  return http.get<PlatformDashboardOverviewResult>('/sys/dashboard/platform-overview', undefined, { signal })
}

/**
 * 读取租户工作区工作台概览
 *
 * @param signal 可选取消信号
 * @returns 租户工作台概览结果
 */
export function fetchWorkspaceDashboardOverview(signal?: AbortSignal): Promise<WorkspaceDashboardOverviewResult> {
  return http.get<WorkspaceDashboardOverviewResult>('/sys/dashboard/workspace-overview', undefined, { signal })
}
