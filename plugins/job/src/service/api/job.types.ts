import type { PageParams } from '@panova/framework/service/types'
import type { JOB_BLOCK_STRATEGY, JOB_GLUE_TYPE, JOB_MISFIRE_STRATEGY, JOB_ROUTE_STRATEGY, JOB_SCHEDULE_TYPE } from '../../enums'

/** XXL-JOB 任务配置，字段沿用 3.5.0 原生语义 */
export interface JobTaskResult {
  id: number
  jobGroup: number
  name: string
  author: string
  alarmEmail: string
  scheduleType: JOB_SCHEDULE_TYPE
  scheduleConf: string
  misfireStrategy: JOB_MISFIRE_STRATEGY
  executorRouteStrategy: JOB_ROUTE_STRATEGY
  executorHandler: string
  executorParam: string
  executorBlockStrategy: JOB_BLOCK_STRATEGY
  executorTimeout: number
  executorFailRetryCount: number
  glueType: JOB_GLUE_TYPE
  glueRemark: string
  glueUpdatetime: string
  childJobId: string
  triggerStatus: number
  triggerLastTime: number
  triggerNextTime: number
  addTime: string
  updateTime: string
  version: number
}

/** 任务新增参数 */
export type JobTaskParams = Pick<JobTaskResult, 'jobGroup' | 'name' | 'author' | 'alarmEmail' | 'scheduleType' | 'scheduleConf' |
  'misfireStrategy' | 'executorRouteStrategy' | 'executorHandler' | 'executorParam' |
  'executorBlockStrategy' | 'executorTimeout' | 'executorFailRetryCount' | 'glueType' | 'glueRemark' | 'childJobId'> & { glueSource: string }

/** 任务更新参数，含版本号 */
export type JobTaskUpdateParams = JobTaskParams & Pick<JobTaskResult, 'version'>

/** 源码只从单独的 GLUE 详情权限入口读取 */
export type JobGlueResult = Pick<JobTaskResult, 'id' | 'jobGroup' | 'glueType' | 'glueRemark' | 'glueUpdatetime' | 'version'> & {
  glueSource: string
}

/** 保存任务源码参数，含所属任务版本号 */
export type JobGlueSaveParams = Pick<JobGlueResult, 'glueSource' | 'glueRemark' | 'version'>

/** 任务搜索条件 */
export type JobTaskSearchParams = Partial<Pick<JobTaskResult, 'jobGroup' | 'triggerStatus' | 'name' | 'executorHandler' | 'author'>>

/** 任务分页查询参数 */
export type JobTaskPageParams = JobTaskSearchParams & PageParams

/** 执行器分组 */
export interface JobGroupResult {
  id: number
  appname: string
  name: string
  addressType: number
  addressList: string
  /** 是否已配置执行器通信令牌；令牌本身不返回给前端 */
  accessTokenFlag: boolean
  registryList: string[]
  updateTime: string
  version: number
}

/**
 * 执行器分组新增参数；AppName 创建后不可修改
 * 新增时必须填写 `accessToken`
 */
export type JobGroupParams = Pick<JobGroupResult, 'appname' | 'name' | 'addressType' | 'addressList'> & { accessToken: string }

/** 执行器分组更新参数，含版本号；留空 `accessToken` 表示保留原令牌 */
export type JobGroupUpdateParams = JobGroupParams & Pick<JobGroupResult, 'version'>

/** 可查询的历史分组，不要求执行器分组仍存在 */
export type JobLogScopeGroupResult = Pick<JobGroupResult, 'id' | 'name'>

/** 日志范围由后端授权结果决定，全部分组权限不能由按钮权限推断 */
export interface JobLogScopeResult {
  allGroups: boolean
  groups: JobLogScopeGroupResult[]
}

/** 任务调度日志 */
export interface JobLogResult {
  id: string
  jobGroup: number
  jobId: number
  executorAddress: string
  executorHandler: string
  executorParam: string
  executorShardingParam: string
  executorFailRetryCount: number
  triggerTime: string
  triggerCode: number
  triggerMsg: string
  handleTime: string
  handleCode: number
  handleMsg: string
  alarmStatus: number
}

/** 任务日志搜索条件 */
export type JobLogSearchParams = Partial<Pick<JobLogResult, 'jobGroup' | 'jobId'>> & {
  logStatus?: number
  filterTime?: string
}

/** 任务日志分页查询参数 */
export type JobLogPageParams = JobLogSearchParams & PageParams

/** 执行器分组搜索条件 */
export type JobGroupSearchParams = Partial<Pick<JobGroupResult, 'appname' | 'name'>>

/** 执行器分组分页查询参数 */
export type JobGroupPageParams = JobGroupSearchParams & PageParams

/** 任务调度概览统计 */
export interface JobOverviewResult {
  jobInfoCount: number
  jobLogCount: number
  jobLogSuccessCount: number
  executorCount: number
}

/** 任务调度趋势图数据 */
export interface JobChartResult {
  triggerDayList: string[]
  triggerDayCountRunningList: number[]
  triggerDayCountSucList: number[]
  triggerDayCountFailList: number[]
  triggerCountRunningTotal: number
  triggerCountSucTotal: number
  triggerCountFailTotal: number
}

/** GLUE 脚本历史版本 */
export interface JobGlueVersionResult {
  id: number
  jobId: number
  glueType: JOB_GLUE_TYPE
  glueSource: string
  glueRemark: string
  addTime: string
  updateTime: string
}

/** 任务日志的增量输出 */
export interface JobLogTailResult {
  fromLineNum: number
  toLineNum: number
  logContent: string
  end: boolean
}

/** 手动触发任务参数 */
export type JobTriggerParams = Partial<Pick<JobTaskResult, 'executorParam'>> & Partial<Pick<JobGroupResult, 'addressList'>>

/** 清理任务日志参数 */
export type JobClearLogParams = Pick<JobLogResult, 'jobGroup' | 'jobId'> & {
  type: number
}
