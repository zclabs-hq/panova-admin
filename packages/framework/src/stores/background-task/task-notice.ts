import type { SystemTaskResult, SystemTaskSignalResult } from '@panova/framework/service/api'
import type { ToastOptions } from '@panova/ui/lib/toast'
import { TASK_STATUS, TASK_TYPE_SOURCE } from '@panova/framework/enums'
import { t } from '@panova/framework/locales'
import { fetchTaskSource } from '@panova/framework/service/api'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { toast } from '@panova/ui/lib/toast'
import { joinDisplayParts } from '@panova/utils/display'
import { saveFileBlob } from '@panova/utils/file'
import { isPresent } from '@panova/utils/value'
import { z } from 'zod'
import { canDownloadTaskResult, taskResultFilesOf, taskSourceFilesOf, taskTitleOf } from './task-display'

/** 任务结束提示的停留时间；打包结果在任务入口也能下载，提示不必常驻 */
const NOTICE_MS = 5_000

/** 服务端推送的任务状态和计数，结构不符时丢弃 */
const taskSignalSchema = z.object({
  id: z.string(),
  status: z.enum(TASK_STATUS),
  total: z.number(),
  succeeded: z.number(),
  failed: z.number(),
}) satisfies z.ZodType<SystemTaskSignalResult>

/**
 * 解析服务端推送的任务状态和计数
 *
 * @param data 事件数据
 * @returns 状态和计数；不是合法 JSON 或结构不符时为 null
 */
export function parseTaskSignal(data: string): Nullable<SystemTaskSignalResult> {
  try {
    const parsed: unknown = JSON.parse(data)

    return taskSignalSchema.safeParse(parsed).data ?? null
  }
  catch {
    return null
  }
}

/**
 * 获取任务结果的下载文件名
 *
 * @param task 有结果文件的任务
 * @returns 服务端提供的文件名，附件压缩包未提供名称时使用单号或任务 ID
 */
export function resultFileName(task: SystemTaskResult): string {
  const name = taskResultFilesOf(task)[0]?.name ?? task.resultFileName ?? task.result?.fileName

  return typeof name === 'string' && name.length > 0
    ? name
    : `${task.businessNo || `attachments-${task.id}`}.zip`
}

/**
 * 在右上角、任务入口附近提示一个任务的结果；打包成功时带“下载”按钮
 *
 * @param task 已结束的任务
 * @param onDownload 下载结果文件
 */
export function showTaskNotice(task: SystemTaskResult, onDownload: (task: SystemTaskResult) => void) {
  const countsFiles = task.category === 'ATTACHMENT'
    || task.type === TASK_TYPE_SOURCE.SYSTEM_FILE_UPLOAD
    || task.type === TASK_TYPE_SOURCE.SYSTEM_FILE_ZIP

  const title = taskTitleOf(task)

  const description = joinDisplayParts([
    task.businessNo,
    countsFiles
      ? t('file.fileCount', { count: task.total })
      : t('common.total', { total: task.total }),
  ])

  const options: ToastOptions = { position: 'top-right', duration: NOTICE_MS }

  if (task.status === TASK_STATUS.FAILED && task.succeeded === 0) {
    toast.error(t('task.notice.failed', { name: title }), {
      ...options,
      description: isPresent(task.errorMessage)
        ? task.errorMessage
        : description,
    })
    return
  }
  if (task.failed > 0) {
    toast.warning(t('task.notice.partial', { name: title, failed: task.failed }), { ...options, description })
    return
  }
  toast.success(t('task.notice.succeeded', { name: title }), {
    ...options,
    description,
    action: canDownloadTaskResult(task)
      ? {
          label: t('file.download'),
          onClick: () => onDownload(task),
        }
      : undefined,
  })
}

/**
 * 下载导入任务上传的工作簿
 *
 * @param task 导入任务
 */
export async function downloadSource(task: SystemTaskResult) {
  try {
    const { blob, fileName } = await fetchTaskSource(task.id)

    const fallbackName = taskSourceFilesOf(task)[0]?.name
      ?? `${task.businessNo || task.typeName || 'import'}-${task.id}.xlsx`

    saveFileBlob(blob, fileName ?? fallbackName)
  }
  catch (error) {
    toastRequestError(error)
  }
}
