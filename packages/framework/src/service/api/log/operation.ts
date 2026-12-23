import type { FetchRequestContext, PageResult } from '@panova/framework/service/types'
import type { LogOperationDetailResult, LogOperationPageParams, LogOperationResult } from './operation.types'
import { http } from '@panova/framework/service/request'

/**
 * 按页面选定的 `recordedAt` 分页查询操作日志，请求支持取消
 * @param data 日志分页筛选、时间范围与排序参数
 * @param context 可选请求上下文，用于取消已过期查询
 */
export function fetchLogOperationPage(data: LogOperationPageParams, context?: FetchRequestContext) {
  return http.post<PageResult<LogOperationResult>>('/log/operation/page', data, { signal: context?.signal })
}

/**
 * 按日志 ID 读取操作详情，包含列表未提供的上下文
 * @param id 日志记录 UUIDv7 主键
 * @param context 可选请求上下文，用于取消已过期查询
 */
export function fetchLogOperationById(id: string, context?: FetchRequestContext) {
  return http.post<LogOperationDetailResult>('/log/operation/detail', { id }, { signal: context?.signal })
}
