import type { FetchRequestContext, PageResult } from '@panova/framework/service/types'
import type { DictOption, SysDictPageParams, SysDictResult } from './dict.types'
import type {
  TableFilterFieldCandidateResult,
  TableFilterFieldCreateParams,
  TableFilterFieldUpdateParams,
} from './table-filter.types'
import { http } from '@panova/framework/service/request'

/**
 * 查询一个表格下的候选字段
 * @param tableKey 需要读取候选字段的表格身份
 * @param context 可选请求上下文
 */
export function fetchTableFilterFieldCandidates(tableKey: string, context?: FetchRequestContext) {
  return http.post<TableFilterFieldCandidateResult[]>(
    '/sys/table-filter-field/candidates',
    { tableKey },
    { signal: context?.signal },
  )
}

/**
 * 分页查询高级筛选配置页可选的数据字典
 * @param data 字典选择器的分页和筛选参数
 * @param context 可选请求上下文
 */
export function fetchTableFilterDictionaryPage(data: SysDictPageParams, context?: FetchRequestContext) {
  return http.post<PageResult<SysDictResult>>('/sys/table-filter-field/dictionaries/page', data, {
    signal: context?.signal,
  })
}

/**
 * 查询高级筛选配置页所选字典的已启用选项
 * @param dictCode 需要加载选项的字典编码
 * @param context 可选请求上下文
 */
export function fetchTableFilterDictionaryItems(dictCode: string, context?: FetchRequestContext) {
  return http.get<DictOption[]>(
    '/sys/table-filter-field/dictionaries/items',
    { dictCode },
    { signal: context?.signal },
  )
}

/**
 * 启用一个后端候选字段
 * @param data 新字段的筛选、排序与展示配置
 */
export function fetchTableFilterFieldCreate(data: TableFilterFieldCreateParams) {
  return http.post<string>('/sys/table-filter-field', data)
}

/**
 * 更新字段展示和允许操作符
 * @param id 需要修改的表格字段 ID
 * @param data 本次更新的字段配置
 */
export function fetchTableFilterFieldUpdate(id: string, data: TableFilterFieldUpdateParams) {
  return http.put(`/sys/table-filter-field/${id}`, data)
}

/**
 * 启用或停用一个筛选字段
 * @param id 需要切换状态的表格字段 ID
 * @param status 目标启用状态
 */
export function fetchTableFilterFieldStatus(id: string, status: number) {
  return http.put(`/sys/table-filter-field/${id}/status`, { status })
}
