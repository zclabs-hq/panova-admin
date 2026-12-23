import type { FetchRequestContext, PageResult } from '@panova/framework/service/types'
import type { LogLoginPageParams, LogLoginResult } from './login.types'
import { http } from '@panova/framework/service/request'

/**
 * 分页读取选定时间范围内的登录记录；没有独立详情接口，查看时使用列表记录
 * @param data 日志分页筛选、时间范围与排序参数
 * @param context 可选请求上下文，用于取消已过期查询
 */
export function fetchLogLoginPage(data: LogLoginPageParams, context?: FetchRequestContext) {
  return http.post<PageResult<LogLoginResult>>('/log/login/page', data, { signal: context?.signal })
}
