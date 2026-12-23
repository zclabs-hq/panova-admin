import type { FetchRequestContext, PageResult } from '@panova/framework/service/types'
import type { OperationHistoryParams, OperationHistoryResult, OperationRequestResult } from './operation-history.types'
import { http } from '@panova/framework/service/request'

/**
 * 分页读取单据的操作记录，各业务单据共用；后端由单据所在模块判断能否读取，未经系统的直接修改一并返回
 *
 * @param bizId 单据 ID
 * @param query 分页、时间范围和操作类型
 * @param context 可选请求上下文，用于取消旧单据的查询
 * @returns 操作记录分页结果
 */
export function fetchOperationHistory(bizId: string, query: OperationHistoryParams, context?: FetchRequestContext) {
  return http.post<PageResult<OperationHistoryResult>>('/log/operation-history/page', { ...query, bizId }, { signal: context?.signal })
}

/**
 * 读取触发单据某条操作的接口请求；操作不属于该单据时后端报未找到
 *
 * @param bizId 单据 ID
 * @param operationId 操作记录 ID
 * @returns 接口请求；这次操作没有接口请求时为 null
 */
export function fetchOperationRequest(bizId: string, operationId: string) {
  return http.post<Nullable<OperationRequestResult>>('/log/operation-history/request', { bizId, operationId })
}
