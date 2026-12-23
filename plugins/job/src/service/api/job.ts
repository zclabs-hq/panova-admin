import type { FetchRequestContext, PageResult } from '@panova/framework/service/types'
import type {
  JobChartResult,
  JobClearLogParams,
  JobGlueResult,
  JobGlueSaveParams,
  JobGlueVersionResult,
  JobGroupPageParams,
  JobGroupParams,
  JobGroupResult,
  JobGroupUpdateParams,
  JobLogPageParams,
  JobLogResult,
  JobLogScopeResult,
  JobLogTailResult,
  JobOverviewResult,
  JobTaskPageParams,
  JobTaskParams,
  JobTaskResult,
  JobTaskUpdateParams,
  JobTriggerParams,
} from './job.types'
import { http } from '@panova/framework/service/request'

/** Panova 任务管理接口的统一前缀 */
const JOB_MANAGEMENT_PATH = '/job/management'

/**
 * 读取任务调度总览
 */
export function fetchJobOverview() {
  return http.post<JobOverviewResult>(`${JOB_MANAGEMENT_PATH}/overview`)
}

/**
 * 读取指定日期范围的执行趋势
 * @param startDate 开始日期与时间
 * @param endDate 结束日期与时间
 */
export function fetchJobChart(startDate: string, endDate: string) {
  return http.post<JobChartResult>(`${JOB_MANAGEMENT_PATH}/overview/chart`, { startDate, endDate })
}

/**
 * 分页查询任务
 * @param params 任务分页查询条件
 * @param context 请求取消信号
 */
export function fetchJobTaskPage(params: JobTaskPageParams, context?: FetchRequestContext) {
  return http.post<PageResult<JobTaskResult>>(`${JOB_MANAGEMENT_PATH}/jobs/page`, params, { signal: context?.signal })
}

/**
 * 读取任务配置
 * @param id 任务 ID
 */
export function fetchJobTask(id: number) {
  return http.post<JobTaskResult>(`${JOB_MANAGEMENT_PATH}/jobs/${id}`)
}

/**
 * 创建任务
 * @param params 新建任务的配置参数
 */
export function fetchJobTaskCreate(params: JobTaskParams) {
  return http.post<string>(`${JOB_MANAGEMENT_PATH}/jobs/create`, params)
}

/**
 * 更新任务配置
 * @param id 任务 ID
 * @param params 任务配置及当前版本号
 */
export function fetchJobTaskUpdate(id: number, params: JobTaskUpdateParams) {
  return http.post<null>(`${JOB_MANAGEMENT_PATH}/jobs/${id}/update`, params)
}

/**
 * 删除任务
 * @param id 任务 ID
 * @param version 任务版本号
 */
export function fetchJobTaskDelete(id: number, version: number) {
  return http.post<null>(`${JOB_MANAGEMENT_PATH}/jobs/${id}/delete`, { version })
}

/**
 * 启用任务调度
 * @param id 任务 ID
 */
export function fetchJobTaskStart(id: number) {
  return http.post<null>(`${JOB_MANAGEMENT_PATH}/jobs/${id}/start`)
}

/**
 * 停止任务调度
 * @param id 任务 ID
 */
export function fetchJobTaskStop(id: number) {
  return http.post<null>(`${JOB_MANAGEMENT_PATH}/jobs/${id}/stop`)
}

/**
 * 提交一次手动执行请求
 * @param id 任务 ID
 * @param params 手动触发参数
 */
export function fetchJobTaskTrigger(id: number, params: JobTriggerParams) {
  return http.post<null>(`${JOB_MANAGEMENT_PATH}/jobs/${id}/trigger`, params)
}

/**
 * 预览下次触发时间
 * @param scheduleType 调度类型
 * @param scheduleConf 调度配置
 */
export function fetchJobTaskNextTime(scheduleType: JobTaskResult['scheduleType'], scheduleConf: string) {
  return http.post<string[]>(`${JOB_MANAGEMENT_PATH}/jobs/next-time`, { scheduleType, scheduleConf })
}

/**
 * 读取当前可访问的执行器分组
 * @param context 请求取消信号
 */
export function fetchJobGroups(context?: FetchRequestContext) {
  return http.post<JobGroupResult[]>(`${JOB_MANAGEMENT_PATH}/groups/list`, undefined, { signal: context?.signal })
}

/**
 * 分页查询执行器分组
 * @param params 执行器分组分页查询条件
 * @param context 请求取消信号
 */
export function fetchJobGroupPage(params: JobGroupPageParams, context?: FetchRequestContext) {
  return http.post<PageResult<JobGroupResult>>(`${JOB_MANAGEMENT_PATH}/groups/page`, params, { signal: context?.signal })
}

/**
 * 读取执行器分组详情及当前版本号
 * @param id 执行器分组 ID
 */
export function fetchJobGroup(id: number) {
  return http.post<JobGroupResult>(`${JOB_MANAGEMENT_PATH}/groups/${id}`)
}

/**
 * 创建执行器分组
 * @param params 新建执行器分组的配置参数
 */
export function fetchJobGroupCreate(params: JobGroupParams) {
  return http.post<null>(`${JOB_MANAGEMENT_PATH}/groups/create`, params)
}

/**
 * 更新执行器分组
 * @param id 执行器分组 ID
 * @param params 执行器分组配置及当前版本号
 */
export function fetchJobGroupUpdate(id: number, params: JobGroupUpdateParams) {
  return http.post<null>(`${JOB_MANAGEMENT_PATH}/groups/${id}/update`, params)
}

/**
 * 删除执行器分组
 * @param id 执行器分组 ID
 * @param version 执行器分组版本号
 */
export function fetchJobGroupDelete(id: number, version: number) {
  return http.post<null>(`${JOB_MANAGEMENT_PATH}/groups/${id}/delete`, { version })
}

/**
 * 分页查询执行记录
 * @param params 执行记录分页查询条件
 * @param context 请求取消信号
 */
export function fetchJobLogPage(params: JobLogPageParams, context?: FetchRequestContext) {
  return http.post<PageResult<JobLogResult>>(`${JOB_MANAGEMENT_PATH}/logs/page`, params, { signal: context?.signal })
}

/**
 * 读取当前账号可查询的现存和历史分组
 * @param context 请求取消信号
 */
export function fetchJobLogScope(context?: FetchRequestContext) {
  return http.post<JobLogScopeResult>(`${JOB_MANAGEMENT_PATH}/logs/scope`, undefined, { signal: context?.signal })
}

/**
 * 读取执行记录详情
 * @param id 执行记录 ID
 */
export function fetchJobLog(id: string) {
  return http.post<JobLogResult>(`${JOB_MANAGEMENT_PATH}/logs/${id}`)
}

/**
 * 从指定行号继续读取执行日志
 * @param id 执行记录 ID
 * @param fromLineNum 开始读取的行号
 * @param context 请求取消信号
 */
export function fetchJobLogTail(id: string, fromLineNum: number, context?: FetchRequestContext) {
  return http.post<JobLogTailResult>(`${JOB_MANAGEMENT_PATH}/logs/${id}/tail`, { fromLineNum }, { signal: context?.signal })
}

/**
 * 请求终止当前执行
 * @param id 执行记录 ID
 */
export function fetchJobLogKill(id: string) {
  return http.post<null>(`${JOB_MANAGEMENT_PATH}/logs/${id}/kill`)
}

/**
 * 按范围清理执行记录
 * @param params 清理范围参数
 */
export function fetchJobLogClear(params: JobClearLogParams) {
  return http.post<null>(`${JOB_MANAGEMENT_PATH}/logs/clear`, params)
}

/**
 * 读取任务源码
 * @param id 任务 ID
 */
export function fetchJobGlue(id: number) {
  return http.post<JobGlueResult>(`${JOB_MANAGEMENT_PATH}/jobs/${id}/glue`)
}

/**
 * 读取任务源码历史
 * @param id 任务 ID
 */
export function fetchJobGlueHistory(id: number) {
  return http.post<JobGlueVersionResult[]>(`${JOB_MANAGEMENT_PATH}/jobs/${id}/glue/history`)
}

/**
 * 保存任务源码并新增历史版本
 * @param id 任务 ID
 * @param params 源码、备注与所属任务版本号
 */
export function fetchJobGlueSave(id: number, params: JobGlueSaveParams) {
  return http.post<null>(`${JOB_MANAGEMENT_PATH}/jobs/${id}/glue/save`, params)
}
