import type { FetchRequestContext, PageResult } from '@panova/framework/service/types'
import type { FileUploadPrepareParams, FileUploadPrepareResult, FileUploadReceiveParams, FileZipParams } from './file.types'
import type { SystemTaskResult, TaskMineParams } from './task.types'
import { FILE_TRANSFER_TIMEOUT_MS, http } from '@panova/framework/service/request'

/**
 * 查询本人未清除的任务，进行中的排在前面，includeHistory 为 false 时只限制已结束任务的显示天数
 * @param params 查询与分页条件
 * @param context 请求上下文，支持取消过期请求
 */
export function fetchTaskMine(params: TaskMineParams, context?: FetchRequestContext) {
  return http.post<PageResult<SystemTaskResult>>('/sys/task/mine', params, { signal: context?.signal })
}

/**
 * 读取本人的一条任务，不受面板天数限制
 * @param id 任务 ID
 * @param signal 取消信号
 */
export function fetchTaskById(id: string, signal?: AbortSignal) {
  return http.get<SystemTaskResult>(`/sys/task/${id}`, undefined, { signal })
}

/**
 * 通过操作日志查看关联任务，服务端校验日志访问权限和任务所属工作区
 * @param operationId 操作日志 ID
 * @param signal 取消信号
 */
export function fetchTaskByOperationLog(operationId: string, signal?: AbortSignal) {
  return http.get<SystemTaskResult>(`/sys/task/operation-log/${operationId}`, undefined, { signal })
}

/**
 * 浏览器执行的任务每 30 秒报告一次仍在进行，超过 5 分钟没有心跳的任务判为中断
 * @param id 任务 ID
 */
export function fetchTaskHeartbeat(id: string) {
  return http.post<SystemTaskResult>('/sys/task/heartbeat', { id })
}

/**
 * 取消自己进行中的任务
 * @param id 任务 ID
 */
export function fetchTaskCancel(id: string) {
  return http.post<SystemTaskResult>('/sys/task/cancel', { id })
}

/**
 * 清除自己已结束的任务，返回清除的条数
 * @param ids 任务 ID
 */
export function fetchTaskClear(ids: string[]) {
  return http.post<number>('/sys/task/clear', { ids })
}

/**
 * 下载任务的结果文件，只有发起人可以下载；结果可能很大，不设超时
 * @param id 任务 ID
 * @param signal 取消信号
 */
export function fetchTaskResult(id: string, signal?: AbortSignal) {
  return http.file(`/sys/task/result/${id}`, { signal, timeout: 0 })
}

/**
 * 按下标下载任务结果文件或 ZIP 分包，下标从 0 开始
 * @param id 任务 ID
 * @param index 成品列表索引
 * @param signal 取消信号
 */
export function fetchTaskResultFile(id: string, index: number, signal?: AbortSignal) {
  return http.file(`/sys/task/${id}/result-files/${index}`, { signal, timeout: 0 })
}

/**
 * 下载导入任务上传的工作簿，服务端复查导入权限和数据范围；文件可能很大，不设超时
 * @param id 任务 ID
 * @param signal 取消信号
 */
export function fetchTaskSource(id: string, signal?: AbortSignal) {
  return http.file(`/sys/task/source/${id}`, { signal, timeout: 0 })
}

/**
 * 通过操作日志下载任务主结果文件，服务端另行校验下载权限
 * @param operationId 操作日志 ID
 * @param signal 取消信号
 */
export function fetchOperationTaskResult(operationId: string, signal?: AbortSignal) {
  return http.file(`/sys/task/operation-log/${operationId}/result`, { signal, timeout: 0 })
}

/**
 * 通过操作日志按下标下载指定结果文件或 ZIP 分包
 * @param operationId 操作日志 ID
 * @param index 成品列表索引
 * @param signal 取消信号
 */
export function fetchOperationTaskResultFile(operationId: string, index: number, signal?: AbortSignal) {
  return http.file(`/sys/task/operation-log/${operationId}/result-files/${index}`, { signal, timeout: 0 })
}

/**
 * 通过操作日志下载导入原件，服务端复核日志访问权限和导入权限
 * @param operationId 操作日志 ID
 * @param signal 取消信号
 */
export function fetchOperationTaskSource(operationId: string, signal?: AbortSignal) {
  return http.file(`/sys/task/operation-log/${operationId}/source`, { signal, timeout: 0 })
}

/**
 * 准备一批附件上传：新建上传任务，逐个返回上传地址或不合格原因
 * @param params 所属单据、附件类型和本批文件
 * @param signal 取消信号
 */
export function fetchTaskFileUploadPrepare(params: FileUploadPrepareParams, signal?: AbortSignal) {
  return http.post<FileUploadPrepareResult>('/sys/task/file-upload/prepare', params, { signal })
}

/**
 * 后端接收方式上传本批的一个文件，表单内容的分隔标记由浏览器生成；所属单据和附件类型取自任务
 * @param file 原件
 * @param params 准备接口返回的任务 ID 和文件序号
 * @param options 取消信号与上传进度回调
 * @param options.signal 取消信号
 * @param options.onProgress 已上传比例，范围 0 到 100
 */
export function fetchTaskFileUploadReceive(
  file: File,
  params: FileUploadReceiveParams,
  options?: { signal?: AbortSignal, onProgress?: (percent: number) => void },
) {
  const form = new FormData()

  form.append('file', file)
  form.append('taskId', params.taskId)
  form.append('taskIndex', String(params.taskIndex))
  return http.post<SystemTaskResult>('/sys/task/file-upload/receive', form, {
    headers: { 'Content-Type': undefined },
    signal: options?.signal,
    timeout: FILE_TRANSFER_TIMEOUT_MS,
    onUploadProgress: (event) => {
      if (event.total)
        options?.onProgress?.(Math.round(event.loaded / event.total * 100))
    },
  })
}

/**
 * 整批传完后确认并结束上传任务；直传的文件此时才登记，重复确认返回同一结果
 * @param id 准备接口返回的任务 ID
 */
export function fetchTaskFileUploadComplete(id: string) {
  return http.post<SystemTaskResult>('/sys/task/file-upload/complete', { id }, { timeout: FILE_TRANSFER_TIMEOUT_MS })
}

/**
 * 提交打包下载任务，返回任务 ID；生成完成后在任务入口下载
 * @param params 附件所属单据及文件 ID
 */
export function fetchTaskFileZip(params: FileZipParams) {
  return http.post<string>('/sys/task/file-zip', params)
}

/**
 * 按上次提交时的模板快照和参数重新导出
 * @param id 原任务 ID
 */
export function fetchTaskExportRetry(id: string) {
  return http.post<string>('/sys/task/export/retry', { id })
}
