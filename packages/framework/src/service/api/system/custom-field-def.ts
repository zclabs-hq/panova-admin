import type { FetchRequestContext, PageResult } from '@panova/framework/service/types'
import type {
  CustomFieldDefCreateParams,
  CustomFieldDefPageParams,
  CustomFieldDefStatusParams,
  CustomFieldDefUpdateParams,
  SysCustomFieldDefResult,
  SysCustomFieldEntityResult,
} from './custom-field-def.types'
import { http } from '@panova/framework/service/request'

// 租户自定义字段定义的后端接口

/**
 * 分页查询当前租户的自定义字段定义
 *
 * @param data 分页与筛选条件
 * @param context 请求上下文，可用取消信号终止过期请求
 * @returns 自定义字段分页结果
 */
export function fetchCustomFieldDefPage(data: CustomFieldDefPageParams, context?: FetchRequestContext) {
  return http.post<PageResult<SysCustomFieldDefResult>>('/sys/custom-field-def/page', {
    ...data,
    fieldType: data.fieldType === ''
      ? undefined
      : data.fieldType,
  }, { signal: context?.signal })
}

/**
 * 查询单条自定义字段定义详情
 *
 * @param id 字段定义 ID
 * @returns 自定义字段定义详情
 */
export function fetchCustomFieldDefById(id: string) {
  return http.get<SysCustomFieldDefResult>(`/sys/custom-field-def/${id}`)
}

/**
 * 新增自定义字段定义
 *
 * @param data 新增字段定义参数
 * @returns 新建字段定义 ID
 */
export function fetchCustomFieldDefCreate(data: CustomFieldDefCreateParams) {
  return http.post<string>('/sys/custom-field-def', data)
}

/**
 * 更新自定义字段定义，实体编码与字段键不可修改
 *
 * @param data 更新字段定义参数
 * @returns 更新结果
 */
export function fetchCustomFieldDefUpdate(data: CustomFieldDefUpdateParams) {
  return http.put('/sys/custom-field-def', data)
}

/**
 * 按 ID 与版本号批量删除自定义字段定义
 *
 * @param items 待删除项的 ID 与版本号列表
 * @returns 删除结果
 */
export function fetchCustomFieldDefDelete(items: Array<{ id: string, version: number }>) {
  return http.delete('/sys/custom-field-def', { data: items })
}

/**
 * 按版本号切换自定义字段启用或停用状态
 *
 * @param id 字段定义 ID
 * @param data 目标状态与乐观锁版本号
 * @returns 更新结果
 */
export function fetchCustomFieldDefUpdateStatus(id: string, data: CustomFieldDefStatusParams) {
  return http.patch(`/sys/custom-field-def/${id}/status`, data)
}

/**
 * 查询已注册支持自定义字段的业务实体下拉列表
 *
 * @param context 请求上下文，可用取消信号终止过期请求
 * @returns 已注册业务实体列表
 */
export function fetchCustomFieldEntities(context?: FetchRequestContext) {
  return http.get<SysCustomFieldEntityResult[]>('/sys/custom-field-def/entities', undefined, { signal: context?.signal })
}
