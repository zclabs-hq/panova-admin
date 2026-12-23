import type { FetchRequestContext, PageResult } from '@panova/framework/service/types'
import type { PositionCreateParams, PositionPageParams, PositionUpdateParams, SysPositionResult } from './position.types'
import { http } from '@panova/framework/service/request'

/**
 * 分页查询岗位列表
 *
 * @param data 分页、筛选和排序条件
 * @param context 请求上下文，可用取消信号（signal）终止过期请求
 * @returns 岗位分页结果
 */
export function fetchPositionPage(data: PositionPageParams, context?: FetchRequestContext) {
  return http.post<PageResult<SysPositionResult>>('/sys/position/page', data, { signal: context?.signal })
}

/**
 * 获取岗位详情
 *
 * @param id 要查询的岗位 ID
 * @returns 岗位
 */
export function fetchPositionById(id: string) {
  return http.get<SysPositionResult>(`/sys/position/${id}`)
}

/**
 * 创建岗位
 *
 * @param data 新增岗位时填写的字段
 * @returns 岗位创建结果
 */
export function fetchPositionCreate(data: PositionCreateParams) {
  return http.post('/sys/position', data)
}

/**
 * 更新岗位
 *
 * @param data 编辑岗位时提交的字段
 * @returns 岗位更新结果
 */
export function fetchPositionUpdate(data: PositionUpdateParams) {
  return http.put('/sys/position', data)
}

/**
 * 批量删除岗位
 * 单条删除传 `[id]` 即可
 *
 * @param ids 要批量删除的岗位 ID
 * @returns 岗位删除结果
 */
export function fetchPositionDelete(ids: string[]) {
  return http.delete('/sys/position', { data: ids })
}
