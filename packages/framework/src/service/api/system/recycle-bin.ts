import type { FetchRequestContext, PageResult } from '@panova/framework/service/types'
import type {
  RecycleBinPageParams,
  RecycleBinResult,
  RecycleBinTypeOptionResult,
} from './recycle-bin.types'
import { http } from '@panova/framework/service/request'

/**
 * 分页查询当前工作区的回收站记录
 *
 * @param data 分页与筛选参数
 * @param context 请求上下文，支持取消过期请求
 * @returns 回收站分页结果
 */
export function fetchRecycleBinPage(data: RecycleBinPageParams, context?: FetchRequestContext) {
  return http.post<PageResult<RecycleBinResult>>('/sys/recycle-bin/page', data, { signal: context?.signal })
}

/**
 * 查询当前工作区已装配的回收站业务类型选项
 *
 * @param context 请求上下文，支持取消过期请求
 * @returns 业务类型选项列表
 */
export function fetchRecycleBinTypes(context?: FetchRequestContext) {
  return http.get<RecycleBinTypeOptionResult[]>('/sys/recycle-bin/types', undefined, { signal: context?.signal })
}

/**
 * 恢复指定回收站记录
 *
 * @param id 回收站记录 ID
 */
export function fetchRecycleBinRestore(id: string) {
  return http.post<null>(`/sys/recycle-bin/${id}/restore`)
}

/**
 * 彻底删除指定回收站记录及原表物理行
 *
 * @param id 回收站记录 ID
 */
export function fetchRecycleBinPurge(id: string) {
  return http.delete<null>(`/sys/recycle-bin/${id}/purge`)
}
