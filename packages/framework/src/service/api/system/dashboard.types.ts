import type { WorkspaceType } from '@panova/framework/enums'
import type { DashboardWidgetSpan } from '@panova/framework/plugin'
import type { PasswordSecurityState } from './auth.types'
import type { TenantUsageResult } from './tenant-plan.types'

/** 单张工作台卡片的布局配置 */
export interface DashboardWidgetLayout {
  /** 卡片唯一注册标识 */
  widgetKey: string
  /** 是否在工作台显示 */
  visible: boolean
  /** 12 栏栅格宽度档位 */
  span: DashboardWidgetSpan
}

/** 个人工作台布局读取结果，与后端 SysUserDashboardLayoutVO 对应 */
export interface DashboardLayoutResult {
  /** 工作区类型编码：1 表示平台后台，2 表示租户工作区 */
  workspaceType: WorkspaceType
  /** 用户是否已保存自定义布局 */
  customized: boolean
  /** 有序卡片布局配置列表 */
  widgets: DashboardWidgetLayout[]
  /** 版本号，未保存自定义布局时为 null */
  version: Nullable<number>
}

/** 保存个人工作台布局请求参数，与后端 SysUserDashboardLayoutSaveDTO 对应 */
export type DashboardLayoutSaveParams = Pick<DashboardLayoutResult, 'workspaceType' | 'widgets' | 'version'>

/** 平台工作台的每日计数 */
export interface PlatformDashboardDailyCount {
  /** 日期文本（yyyy-MM-dd） */
  date: string
  /** 当日数量 */
  count: number
}

/** 平台工作台套餐租户分布记录 */
export interface PlatformDashboardPlanDistribution {
  /** 套餐 ID，未分配套餐时为空 */
  planId: Nullable<string>
  /** 套餐名称，未分配套餐时为空 */
  planName: Nullable<string>
  /** 归属该套餐的租户数 */
  tenantCount: number
}

/** 平台工作台接口请求与异常趋势数据 */
export interface PlatformDashboardApiTrendPoint {
  /** 日期文本（yyyy-MM-dd） */
  date: string
  /** 当日接口请求数 */
  apiCount: number
  /** 当日系统异常数 */
  exceptionCount: number
}

/** 平台工作台系统级概览结果，与后端 SysPlatformDashboardVO 对应 */
export interface PlatformDashboardOverviewResult {
  /** 租户总数 */
  totalTenants: number
  /** 正常租户数 */
  activeTenants: number
  /** 7 天内临期租户数 */
  expiringSoonTenants: number
  /** 停用或过期租户数 */
  disabledOrExpiredTenants: number
  /** 当前在线活跃会话数 */
  activeSessions: number
  /** 今日登录次数 */
  todayLoginCount: number
  /** 今日登录失败次数 */
  todayLoginFailureCount: number
  /** 今日接口请求总数 */
  todayApiCount: number
  /** 今日系统异常数 */
  todayExceptionCount: number
  /** 近 30 天新增租户趋势 */
  tenantGrowthTrend: PlatformDashboardDailyCount[]
  /** 套餐租户占比 */
  planDistributions: PlatformDashboardPlanDistribution[]
  /** 近 7 天接口与系统异常趋势 */
  recentApiTrend: PlatformDashboardApiTrendPoint[]
}

/** 租户工作台最新可见公告摘要 */
export interface WorkspaceDashboardAnnouncement {
  /** 公告 ID */
  id: string
  /** 公告标题 */
  title: string
  /** 栏目编码 */
  sectionCode?: string
  /** 紧急程度 */
  urgency?: string
  /** 是否置顶 */
  top: boolean
  /** 当前用户是否已读 */
  read: boolean
  /** 发布时间 */
  publishedAt?: string
}

/** 租户工作台近期后台任务摘要 */
export interface WorkspaceDashboardRecentTask {
  /** 任务 ID */
  id: string
  /** 任务类型键 */
  type: string
  /** 按当前语言翻译的类型名称 */
  typeName: string
  /** 任务状态 */
  status?: string
  /** 总条目数 */
  total?: number
  /** 成功条目数 */
  succeeded?: number
  /** 失败条目数 */
  failed?: number
  /** 创建时间 */
  createdAt?: string
  /** 完成时间 */
  finishedAt?: string
}

/** 租户工作台近期登录安全记录 */
export interface WorkspaceDashboardLoginRecord {
  /** 登录发生时间 */
  occurredAt?: string
  /** 来源 IP */
  clientIp?: string
  /** IP 归属地 */
  clientRegion?: string
  /** 登录端类型 */
  loginDevice?: string
  /** 登录动作 */
  action?: string
  /** 登录结果 */
  result?: string
}

/** 租户工作台系统级概览结果，与后端 SysWorkspaceDashboardVO 对应 */
export interface WorkspaceDashboardOverviewResult {
  /** 当前租户名称 */
  tenantName?: string
  /** 当前套餐名称 */
  planName?: string
  /** 租户到期日期 */
  expiredDate?: Nullable<string>
  /** 未读站内信数 */
  unreadMessageCount: number
  /** 未读公告数 */
  unreadAnnouncementCount: number
  /** 进行中后台任务数 */
  activeTaskCount: number
  /** 租户资源配额用量 */
  quotas: TenantUsageResult[]
  /** 最新可见公告列表 */
  announcements: WorkspaceDashboardAnnouncement[]
  /** 近期后台任务列表 */
  recentTasks: WorkspaceDashboardRecentTask[]
  /** 近期登录安全记录 */
  recentLogins: WorkspaceDashboardLoginRecord[]
  /** 密码安全状态 */
  passwordSecurity?: Nullable<PasswordSecurityState>
}
