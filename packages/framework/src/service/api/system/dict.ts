import type { FetchRequestContext, PageResult } from '@panova/framework/service/types'
import type {
  DictOption,
  SysDictCreateParams,
  SysDictEntryResult,
  SysDictItemCreateParams,
  SysDictItemPageParams,
  SysDictItemUpdateParams,
  SysDictPageParams,
  SysDictResult,
  SysDictUpdateParams,
} from './dict.types'
import { http } from '@panova/framework/service/request'

// 字典和字典项的后端接口

/**
 * 分页查询字典列表
 *
 * @param data 分页、筛选和排序条件
 * @param context 请求上下文，可用取消信号（signal）终止过期请求
 * @returns 字典分页结果
 */
export function fetchDictPage(data: SysDictPageParams, context?: FetchRequestContext) {
  return http.post<PageResult<SysDictResult>>('/sys/dict/page', data, { signal: context?.signal })
}

/**
 * 获取字典详情
 *
 * @param id 要查询的字典 ID
 * @returns 字典
 */
export function fetchDictById(id: string) {
  return http.get<SysDictResult>(`/sys/dict/${id}`)
}

/**
 * 创建字典
 *
 * @param data 新增字典时填写的字段
 * @returns 字典创建结果
 */
export function fetchDictCreate(data: SysDictCreateParams) {
  return http.post('/sys/dict', data)
}

/**
 * 更新字典
 *
 * @param data 编辑字典时提交的字段
 * @returns 字典更新结果
 */
export function fetchDictUpdate(data: SysDictUpdateParams) {
  return http.put('/sys/dict', data)
}

/**
 * 批量删除字典
 * 单条删除传 `[id]` 即可；命中内置字典会整批回滚
 *
 * @param ids 要批量删除的字典 ID
 * @returns 字典删除结果
 */
export function fetchDictDelete(ids: string[]) {
  return http.delete('/sys/dict', { data: ids })
}

/**
 * 分页查询字典项列表
 *
 * @param data 分页、筛选和排序条件
 * @param context 请求上下文，可用取消信号（signal）终止过期请求
 * @returns 字典项分页结果
 */
export function fetchDictItemPage(data: SysDictItemPageParams, context?: FetchRequestContext) {
  return http.post<PageResult<SysDictEntryResult>>('/sys/dict/item/page', data, { signal: context?.signal })
}

/**
 * 获取字典项详情
 *
 * @param id 要查询的字典项 ID
 * @returns 字典项
 */
export function fetchDictItemById(id: string) {
  return http.get<SysDictEntryResult>(`/sys/dict/item/${id}`)
}

/**
 * 创建字典项
 *
 * @param data 新增字典项时填写的字段
 * @returns 字典项创建结果
 */
export function fetchDictItemCreate(data: SysDictItemCreateParams) {
  return http.post('/sys/dict/item', data)
}

/**
 * 更新字典项
 *
 * @param data 编辑字典项时提交的字段
 * @returns 字典项更新结果
 */
export function fetchDictItemUpdate(data: SysDictItemUpdateParams) {
  return http.put('/sys/dict/item', data)
}

/**
 * 批量删除字典项
 * 单条删除传 `[id]` 即可；命中内置字典项会整批回滚
 *
 * @param ids 要批量删除的字典项 ID
 * @returns 字典项删除结果
 */
export function fetchDictItemDelete(ids: string[]) {
  return http.delete('/sys/dict/item', { data: ids })
}

/**
 * 一次获取所有启用的字典项，按 `dictCode` 分组，并在组内按 `sort` 升序排列
 * 调用后端带本地缓存的接口；新增、修改或删除字典及字典项后需主动刷新
 *
 * @returns 按字典编码分组的启用字典项
 */
export function fetchDictItemAll() {
  return http.get<Record<string, DictOption[]>>('/sys/dict/item/options')
}
