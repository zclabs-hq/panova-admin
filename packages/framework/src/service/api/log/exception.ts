import type { FetchRequestContext, PageResult } from '@panova/framework/service/types'
import type { LogExceptionDetailResult, LogExceptionGroupResult, LogExceptionPageParams, LogExceptionResult } from './exception.types'
import { http } from '@panova/framework/service/request'

/**
 * 按页面选定的 `recordedAt` 分页查询逐条异常，请求支持取消
 * @param data 日志分页筛选、时间范围与排序参数
 * @param context 可选请求上下文，用于取消已过期查询
 */
export function fetchLogExceptionPage(data: LogExceptionPageParams, context?: FetchRequestContext) {
  return http.post<PageResult<LogExceptionResult>>('/log/exception/page', data, { signal: context?.signal })
}

/**
 * 按异常指纹汇总选定时间范围内的记录，用于查看发生次数和最近一次消息
 * @param data 日志分页筛选、时间范围与排序参数
 * @param context 可选请求上下文，用于取消已过期查询
 */
export function fetchLogExceptionGroupPage(data: LogExceptionPageParams, context?: FetchRequestContext) {
  return http.post<PageResult<LogExceptionGroupResult>>('/log/exception/group/page', data, { signal: context?.signal })
}

/**
 * 按日志 ID 读取异常详情和上下文，堆栈由独立接口加载
 * @param id 日志记录 UUIDv7 主键
 * @param context 可选请求上下文，用于取消已过期查询
 */
export function fetchLogExceptionById(id: string, context?: FetchRequestContext) {
  return http.post<LogExceptionDetailResult>('/log/exception/detail', { id }, { signal: context?.signal })
}

/**
 * 按日志 ID 单独读取堆栈，页面展开堆栈且通过权限检查后才调用
 * @param id 日志记录 UUIDv7 主键
 * @param context 可选请求上下文，用于取消已过期查询
 */
export function fetchLogExceptionStack(id: string, context?: FetchRequestContext) {
  return http.post<LogExceptionDetailResult>('/log/exception/stack', { id }, { signal: context?.signal })
}
