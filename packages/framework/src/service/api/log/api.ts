import type { FetchRequestContext, PageResult } from '@panova/framework/service/types'
import type { LogApiDetailResult, LogApiPageParams, LogApiResult } from './api.types'
import { http } from '@panova/framework/service/request'

/**
 * 按页面选定的 `recordedAt` 分页查询接口日志，请求支持取消
 * @param data 日志分页筛选、时间范围与排序参数
 * @param context 可选请求上下文，用于取消已过期查询
 */
export function fetchLogApiPage(data: LogApiPageParams, context?: FetchRequestContext) {
  return http.post<PageResult<LogApiResult>>('/log/api/page', data, { signal: context?.signal })
}

/**
 * 按日志 ID 读取概要、头和查询参数，请求与响应正文由独立接口加载
 * @param id 日志记录 UUIDv7 主键
 * @param context 可选请求上下文，用于取消已过期查询
 */
export function fetchLogApiById(id: string, context?: FetchRequestContext) {
  return http.post<LogApiDetailResult>('/log/api/detail', { id }, { signal: context?.signal })
}

/**
 * 读取单条日志的请求与响应正文；请求成功但正文为空，不等于没有读取权限
 * @param id 日志记录 UUIDv7 主键
 * @param context 可选请求上下文，用于取消已过期查询
 */
export function fetchLogApiBody(id: string, context?: FetchRequestContext) {
  return http.post<LogApiDetailResult>('/log/api/body', { id }, { signal: context?.signal })
}
