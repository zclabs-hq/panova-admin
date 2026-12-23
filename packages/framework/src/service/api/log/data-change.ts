import type { FetchRequestContext, PageResult } from '@panova/framework/service/types'
import type { LogDataChangePageParams, LogDataChangeResult } from './data-change.types'
import { http } from '@panova/framework/service/request'

/**
 * 按页面选定的 `recordedAt` 分页查询数据变更，请求支持取消
 * @param data 日志分页筛选、时间范围与排序参数
 * @param context 可选请求上下文，用于取消已过期查询
 */
export function fetchLogDataChangePage(data: LogDataChangePageParams, context?: FetchRequestContext) {
  return http.post<PageResult<LogDataChangeResult>>('/log/data-change/page', data, { signal: context?.signal })
}

/**
 * 按日志 ID 读取变更详情，同时返回被变更记录的 rowId 供履历定位
 * @param id 日志记录 UUIDv7 主键
 * @param context 可选请求上下文，用于取消已过期查询
 */
export function fetchLogDataChangeById(id: string, context?: FetchRequestContext) {
  return http.post<LogDataChangeResult>('/log/data-change/detail', { id }, { signal: context?.signal })
}
