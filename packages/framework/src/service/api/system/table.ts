import type { FetchRequestContext } from '@panova/framework/service/types'
import type { TableInitializeResult } from './table.types'
import { http } from '@panova/framework/service/request'

/**
 * 按稳定表格标识统一初始化列布局、筛选配置、字段权限分组和可见自定义字段
 * @param tableKey 表格的稳定身份标识
 * @param context 可选请求上下文，用于取消旧请求
 */
export function fetchTableInitialize(tableKey: string, context?: FetchRequestContext) {
  return http.post<TableInitializeResult>(
    '/sys/table/initialize',
    { tableKey },
    { signal: context?.signal },
  )
}
