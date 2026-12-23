import type { CommonStatus } from '@panova/framework/enums'
import type { FetchRequestContext, PageResult } from '@panova/framework/service/types'
import type {
  FileStorageConfigResult,
  FileStorageCreateParams,
  FileStorageDriverResult,
  FileStoragePageParams,
  FileStorageTestParams,
  FileStorageUpdateParams,
} from './file-storage.types'
import { http } from '@panova/framework/service/request'

// 存储配置的后端接口，仅平台工作区可用

/**
 * 已启用的存储驱动及配置项
 *
 * @param signal 取消信号
 * @returns 驱动列表
 */
export function fetchFileStorageDrivers(signal?: AbortSignal) {
  return http.get<FileStorageDriverResult[]>('/sys/file-storage/drivers', undefined, { signal })
}

/**
 * 分页查询存储配置
 *
 * @param params 查询条件和分页
 * @param context 请求上下文，可用取消信号终止过期请求
 * @returns 存储配置分页结果
 */
export function fetchFileStoragePage(params: FileStoragePageParams, context?: FetchRequestContext) {
  return http.post<PageResult<FileStorageConfigResult>>('/sys/file-storage/page', params, { signal: context?.signal })
}

/**
 * 查询存储配置详情，不含密钥内容
 *
 * @param id 配置 ID
 * @returns 存储配置
 */
export function fetchFileStorageById(id: string) {
  return http.get<FileStorageConfigResult>(`/sys/file-storage/${id}`)
}

/**
 * 新建存储配置
 *
 * @param data 存储标识、驱动和配置项
 * @returns 新配置 ID
 */
export function fetchFileStorageCreate(data: FileStorageCreateParams) {
  return http.post<string>('/sys/file-storage', data)
}

/**
 * 修改存储配置
 *
 * @param data 名称、配置项和版本号
 * @returns 修改结果
 */
export function fetchFileStorageUpdate(data: FileStorageUpdateParams) {
  return http.put('/sys/file-storage', data)
}

/**
 * 启用或停用存储
 *
 * @param id 配置 ID
 * @param status 目标状态
 * @returns 修改结果
 */
export function fetchFileStorageUpdateStatus(id: string, status: CommonStatus) {
  return http.patch(`/sys/file-storage/${id}/status`, { status })
}

/**
 * 设为平台默认存储
 *
 * @param id 配置 ID
 * @returns 修改结果
 */
export function fetchFileStorageSetDefault(id: string) {
  return http.patch(`/sys/file-storage/${id}/default`)
}

/**
 * 删除存储配置
 *
 * @param ids 配置 ID
 * @returns 删除结果
 */
export function fetchFileStorageDelete(ids: string[]) {
  return http.delete('/sys/file-storage', { data: ids })
}

/**
 * 测试连接时写入一个临时文件，查询其元数据后删除；不保存本次配置
 *
 * @param data 表单中的配置
 * @returns 测试结果
 */
export function fetchFileStorageTest(data: FileStorageTestParams) {
  return http.post('/sys/file-storage/test', data)
}
