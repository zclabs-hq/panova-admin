import type { FetchRequestContext, PageResult } from '@panova/framework/service/types'
import type {
  BusinessFileOptionsResult,
  BusinessFileOwnerParams,
  BusinessFileRemoveParams,
  BusinessFileThumbnailParams,
  FileOverviewResult,
  FilePageParams,
  FileShareResult,
  FileStorageResult,
  FileThumbnailResult,
  SystemFileResult,
} from './file.types'
import { FILE_TRANSFER_TIMEOUT_MS, http } from '@panova/framework/service/request'
import { create } from 'axios'

/** 直传对象存储的请求实例：不经过 Panova 的拦截器，不带登录令牌；大文件上传不设超时，由取消信号中止 */
const directUploadClient = create({ timeout: 0 })

/**
 * 文件分页
 * @param params 查询条件和分页
 * @param context 取消信号
 */
export function fetchFilePage(params: FilePageParams, context?: FetchRequestContext) {
  return http.post<PageResult<SystemFileResult>>('/sys/file/page', params, { signal: context?.signal })
}

/**
 * 按分类和存储统计当前可见文件
 * @param signal 取消信号
 */
export function fetchFileOverview(signal?: AbortSignal) {
  return http.post<FileOverviewResult[]>('/sys/file/overview', {}, { signal })
}

/**
 * 未删除的存储配置及分享时长上限，包含已停用的配置
 * @param signal 取消信号
 */
export function fetchFileStorages(signal?: AbortSignal) {
  return http.post<FileStorageResult[]>('/sys/file/storage/options', {}, { signal })
}

/**
 * 当前可见文件中出现过的来源编码
 * @param signal 取消信号
 */
export function fetchFileBusinesses(signal?: AbortSignal) {
  return http.post<string[]>('/sys/file/business/options', {}, { signal })
}

/**
 * 读取原件；原件可能很大，不设超时，由调用方通过取消信号中止
 * @param id 文件 ID
 * @param signal 取消信号
 */
export function fetchFileContent(id: string, signal?: AbortSignal) {
  return http.blob(`/sys/file/content/${id}`, { signal, timeout: 0 })
}

/**
 * 读取图片缩略图，由后端生成并缓存
 * @param id 文件 ID
 * @param signal 取消信号
 */
export function fetchFileThumbnail(id: string, signal?: AbortSignal) {
  return http.blob(`/sys/file/thumbnail/${id}`, { signal })
}

/**
 * 批量删除文件
 * @param ids 文件 ID
 */
export function fetchFileDelete(ids: string[]) {
  return http.delete<void>('/sys/file', { data: ids })
}

/**
 * 生成分享链接，每次调用都生成新链接
 * @param fileId 文件 ID
 * @param durationSeconds 有效秒数
 * @param signal 取消信号
 */
export function fetchFileShare(fileId: string, durationSeconds: number, signal?: AbortSignal) {
  return http.post<FileShareResult>('/sys/file/share', { fileId, durationSeconds }, { signal })
}

/**
 * 读取单据的有效附件
 * @param params 附件所属单据
 * @param signal 取消信号
 */
export function fetchBusinessFiles(params: BusinessFileOwnerParams, signal?: AbortSignal) {
  return http.post<SystemFileResult[]>('/sys/business-file/list', params, { signal })
}

/**
 * 打开附件弹框时读取附件类型、生效的模板和上传、打包上限
 * @param params 附件所属单据
 * @param signal 取消信号
 */
export function fetchBusinessFileOptions(params: BusinessFileOwnerParams, signal?: AbortSignal) {
  return http.post<BusinessFileOptionsResult>('/sys/business-file/options', params, { signal })
}

/**
 * 按预签名地址把文件直接写入对象存储；签名包含的请求头必须原样带上，对象已存在时存储返回 412
 * @param url 预签名地址
 * @param headers 签名包含的请求头
 * @param file 原件
 * @param options 取消信号与上传进度回调
 * @param options.signal 取消信号
 * @param options.onProgress 已上传比例，范围 0 到 100
 */
export async function fetchFileDirectUpload(
  url: string,
  headers: Record<string, string>,
  file: File,
  options?: { signal?: AbortSignal, onProgress?: (percent: number) => void },
) {
  await directUploadClient.put(url, file, {
    headers,
    signal: options?.signal,
    onUploadProgress: (event) => {
      if (event.total)
        options?.onProgress?.(Math.round(event.loaded / event.total * 100))
    },
  })
}

/**
 * 读取单据附件原件，服务端核对文件属于该单据；不设超时，由调用方通过取消信号中止
 * @param id 文件 ID
 * @param owner 附件所属单据
 * @param signal 取消信号
 */
export function fetchBusinessFileContent(id: string, owner: BusinessFileOwnerParams, signal?: AbortSignal) {
  return http.blob(`/sys/business-file/content/${id}`, { params: owner, signal, timeout: 0 })
}

/** 批量读取附件缩略图时单次最多的文件数，与后端 SysFileThumbnailDTO 一致 */
export const BUSINESS_FILE_THUMBNAIL_BATCH_SIZE = 20

/**
 * 批量读取单据附件的缩略图，服务端核对文件属于该单据；首次访问需生成缩略图，使用文件传输超时
 * @param params 附件所属单据及文件 ID
 * @param signal 取消信号
 */
export function fetchBusinessFileThumbnails(params: BusinessFileThumbnailParams, signal?: AbortSignal) {
  return http.post<FileThumbnailResult[]>('/sys/business-file/thumbnails', params, {
    signal,
    timeout: FILE_TRANSFER_TIMEOUT_MS,
  })
}

/**
 * 删除单据附件
 * @param params 附件所属单据及文件 ID
 */
export function fetchBusinessFileDelete(params: BusinessFileRemoveParams) {
  return http.delete<void>('/sys/business-file', { data: params })
}
