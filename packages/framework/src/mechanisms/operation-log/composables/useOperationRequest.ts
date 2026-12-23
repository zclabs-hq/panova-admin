import type { OperationRequestResult } from '@panova/framework/service/api'
import type { MaybeRefOrGetter } from 'vue'
import type { OperationLogQueries } from '../definition'
import { HOUR_MS } from '@panova/framework/constants'
import { useQuery } from '@tanstack/vue-query'
import { computed, toValue } from 'vue'
import { operationLogKeys } from './utils/operation-log-keys'

/** 接口日志异步写入，操作后这段时间内查不到时可能还没写入；与后端在操作前后查找接口日志的范围一致 */
const API_LOG_PENDING_MS = HOUR_MS

/**
 * 接口请求的缓存时长：完整记录、没有接口请求或确已过期的结果不会再变，一直使用缓存；
 * 刚发生的操作查不到接口日志时可能还没写入，标为过期，再次展开时重新读取
 *
 * @param request 最近一次读取的接口请求，还没读取时为 undefined
 * @returns 缓存保持新鲜的毫秒数
 */
function requestStaleTime(request: Nullable<OperationRequestResult> | undefined): number {
  return request?.expired && Date.now() - Date.parse(request.occurredAt) < API_LOG_PENDING_MS
    ? 0
    : Number.POSITIVE_INFINITY
}

/**
 * 按需读取某条操作所在的接口请求；展开“接口请求”时才请求
 *
 * @param queries 页面声明中的读取接口
 * @param id 单据 ID
 * @param operationId 操作 ID
 * @param enabled 是否已展开
 * @returns 接口请求查询
 */
export function useOperationRequest(
  queries: OperationLogQueries,
  id: MaybeRefOrGetter<string>,
  operationId: MaybeRefOrGetter<string>,
  enabled: MaybeRefOrGetter<boolean>,
) {
  return useQuery({
    queryKey: computed(() => operationLogKeys.request(queries, toValue(id), toValue(operationId))),
    enabled: computed(() => toValue(enabled)),
    staleTime: query => requestStaleTime(query.state.data),
    queryFn: () => queries.fetchRequest(toValue(id), toValue(operationId)),
  })
}
