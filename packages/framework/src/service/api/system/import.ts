import type { ImportSubmitParams } from './import.types'
import { FILE_TRANSFER_TIMEOUT_MS, http } from '@panova/framework/service/request'

// 统一导入后端接口

/**
 * 以 multipart 提交导入任务，command 传导入参数，files 传一个或多个文件
 *
 * @param data 导入命令参数及上传文件列表
 * @param signal 取消信号
 * @returns 后台任务 ID
 */
export function fetchSystemImportSubmit(data: ImportSubmitParams, signal?: AbortSignal) {
  const form = new FormData()

  const payload = JSON.stringify(data.command)

  const commandBlob = new Blob([payload], { type: 'application/json' })

  form.append('command', commandBlob)
  for (const file of data.files) {
    form.append('files', file)
  }
  return http.post<string>('/sys/import', form, {
    headers: { 'Content-Type': undefined },
    signal,
    timeout: FILE_TRANSFER_TIMEOUT_MS,
  })
}
