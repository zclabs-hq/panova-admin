import type { I18nFn } from '@panova/framework/locales'
import type {
  SystemTaskResult,
  TaskErrorResult,
  TaskResultFileResult,
  TaskSourceFileResult,
} from '@panova/framework/service/api'
import type { Component } from 'vue'
import { Download, FileArchive, FileDown, FileUp, ListTodo, Upload } from '@lucide/vue'
import { MINUTE_MS } from '@panova/framework/constants'
import { FILE_FORMAT, TASK_STATUS, TASK_TYPE_SOURCE } from '@panova/framework/enums'
import { dayjs, formatDurationFromMinutes } from '@panova/framework/lib/dayjs'
import { formatLocaleLabel } from '@panova/framework/locales'
import { EMPTY_VALUE_PLACEHOLDER, joinDisplayParts } from '@panova/utils/display'
import { isEnumValue } from '@panova/utils/value'

/**
 * 读取任务标题，未提供标题时使用任务类型名称
 *
 * @param task 后台任务
 * @returns 展示标题
 */
export function taskTitleOf(task: SystemTaskResult): string {
  return task.title || task.typeName
}

/**
 * 判断任务是否属于导出类（单据导出或数据导出）
 *
 * @param task 后台任务
 * @returns 单据导出或数据导出时返回 true
 */
export function isExportTask(task: SystemTaskResult): boolean {
  return task.category === 'DOCUMENT'
    || task.category === 'DATASET'
    || task.type === TASK_TYPE_SOURCE.SYSTEM_EXPORT
    || task.type === 'system:export-data'
}

/**
 * 判断任务是否属于导入类
 *
 * @param task 后台任务
 * @returns 导入任务时返回 true
 */
export function isImportTask(task: SystemTaskResult): boolean {
  return task.category === 'IMPORT' || task.type === TASK_TYPE_SOURCE.SYSTEM_IMPORT
}

/**
 * 按任务分类和类型选择图标
 *
 * @param task 后台任务
 * @returns Lucide 图标组件
 */
export function taskCategoryIcon(task: SystemTaskResult): Component {
  if (task.type === TASK_TYPE_SOURCE.SYSTEM_FILE_UPLOAD) {
    return Upload
  }
  if (task.type === TASK_TYPE_SOURCE.SYSTEM_FILE_ZIP) {
    return FileArchive
  }
  if (isImportTask(task)) {
    return FileUp
  }
  if (task.category === 'DOCUMENT' || task.type === TASK_TYPE_SOURCE.SYSTEM_EXPORT) {
    return FileDown
  }
  if (task.category === 'DATASET' || task.type === 'system:export-data') {
    return Download
  }
  return ListTodo
}

/**
 * 优先使用源文件列表，旧任务只有一个源文件时将它转为列表
 *
 * @param task 后台任务
 * @returns 源文件列表
 */
export function taskSourceFilesOf(task: SystemTaskResult): TaskSourceFileResult[] {
  if (task.sourceFiles?.length) {
    return task.sourceFiles
  }
  if (task.hasSourceFile) {
    return [
      {
        fileId: task.sourceFileId ?? task.id,
        name: task.sourceFileName ?? `${task.businessNo || task.typeName || 'source'}-${task.id}`,
        size: 0,
      },
    ]
  }
  return []
}

/**
 * 优先使用结果文件列表，旧任务只有主结果文件时将它转为列表
 *
 * @param task 后台任务
 * @returns 成品文件列表
 */
export function taskResultFilesOf(task: SystemTaskResult): TaskResultFileResult[] {
  if (task.resultFiles?.length) {
    return task.resultFiles
  }
  if (task.hasResultFile) {
    return [
      {
        fileId: task.resultFileId ?? task.id,
        name: task.resultFileName ?? task.result?.fileName ?? `${task.businessNo || `attachments-${task.id}`}.zip`,
        size: 0,
        range: null,
      },
    ]
  }
  return []
}

/**
 * 优先使用服务端汇总的错误明细，旧任务按文件和行收集错误，缺少明细时显示失败原因
 *
 * @param task 后台任务
 * @returns 错误明细列表
 */
export function taskErrorsOf(task: SystemTaskResult): TaskErrorResult[] {
  if (task.errors?.length) {
    return task.errors
  }

  const fileErrors: TaskErrorResult[] = (task.result?.files ?? [])
    .filter(file => Boolean(file.reason))
    .map(file => ({
      file: file.name,
      reason: file.reason ?? '',
    }))

  const legacyErrors = task.result?.errors ?? []

  const merged = [
    ...fileErrors,
    ...legacyErrors,
  ]

  if (merged.length > 0) {
    return merged
  }
  if (task.status === TASK_STATUS.FAILED && task.errorMessage) {
    return [
      { reason: task.errorMessage },
    ]
  }
  return []
}

/**
 * 判断成品或错误文件当前是否允许下载
 *
 * @param task 后台任务
 * @param now 用于校验过期时间的当前时刻
 * @returns 允许下载时返回 true
 */
export function canDownloadTaskResult(task: SystemTaskResult, now: Date = new Date()): boolean {
  if (task.canDownloadResult === false || task.status === TASK_STATUS.EXPIRED) {
    return false
  }
  if (task.expiresAt && !dayjs(task.expiresAt).isAfter(now)) {
    return false
  }
  return task.hasResultFile || (task.resultFiles?.length ?? 0) > 0
}

/**
 * 判断源文件当前是否允许下载
 *
 * @param task 后台任务
 * @returns 允许下载时返回 true
 */
export function canDownloadTaskSource(task: SystemTaskResult): boolean {
  if (task.canDownloadSource === false) {
    return false
  }
  return task.hasSourceFile || (task.sourceFiles?.length ?? 0) > 0
}

/**
 * 格式化任务耗时，不足一分钟精确到 0.1 秒，一分钟及以上展示近似时长
 *
 * @param startedAt 开始时间
 * @param finishedAt 结束时间
 * @param t 翻译函数
 * @returns 耗时文案；未结束或时间缺失时返回占位符
 */
export function formatTaskDuration(
  startedAt: Nullable<string> | undefined,
  finishedAt: Nullable<string> | undefined,
  t: I18nFn,
): string {
  if (!startedAt || !finishedAt) {
    return EMPTY_VALUE_PLACEHOLDER
  }

  const diffMs = dayjs(finishedAt).diff(dayjs(startedAt))

  if (!Number.isFinite(diffMs) || diffMs < 0) {
    return EMPTY_VALUE_PLACEHOLDER
  }
  if (diffMs < MINUTE_MS) {
    const seconds = diffMs === 0
      ? 0
      : Math.max(0.1, Number((diffMs / 1000).toFixed(1)))

    return t('task.durationSeconds', { n: seconds })
  }
  return formatDurationFromMinutes(Math.max(1, Math.round(diffMs / MINUTE_MS)))
}

/**
 * 将文档语言代码转为可读名称
 *
 * @param locale 语言代码
 * @param t 翻译函数
 * @returns 本地化语言名称
 */
export function formatTaskLocale(locale: Nullable<string> | undefined, t: I18nFn): string {
  return formatLocaleLabel(locale, t)
}

/**
 * 将导出格式列表转为可读文本
 *
 * @param formats 格式清单
 * @param t 翻译函数
 * @returns 拼接后的格式文案
 */
export function formatTaskFormats(formats: Nullable<readonly string[]> | undefined, t: I18nFn): string {
  if (!formats?.length) {
    return ''
  }
  return formats.map(format =>
    isEnumValue(FILE_FORMAT, format)
      ? t(`file.template.format.${format}`)
      : format,
  ).join(' / ')
}

/**
 * 导入任务的副标题显示源文件名，导出任务显示模板、语言和格式，附件任务显示所属单据
 *
 * @param task 后台任务
 * @param t 翻译函数
 * @param options 可选展示配置
 * @param options.includeTotal 导出单据时是否附带勾选条数
 * @returns 副标题文案
 */
export function taskSubtitleOf(
  task: SystemTaskResult,
  t: I18nFn,
  options?: { includeTotal?: boolean },
): string {
  if (isImportTask(task)) {
    const sources = taskSourceFilesOf(task)

    if (sources.length > 1) {
      return t('task.subtitle.manyFiles', { first: sources[0]!.name, count: sources.length })
    }
    return sources[0]?.name ?? task.businessNo ?? task.purposeName ?? ''
  }

  if (isExportTask(task)) {
    const countText = options?.includeTotal && task.category === 'DOCUMENT' && task.total > 0
      ? t('task.subtitle.selectedCount', { count: task.total })
      : null

    return joinDisplayParts([
      task.templateName,
      formatTaskLocale(task.locale, t),
      formatTaskFormats(task.formats, t),
      countText,
      !task.templateName
        ? task.businessNo
        : null,
    ])
  }

  if (task.businessNo) {
    return t('task.subtitle.attachmentsOf', { no: task.businessNo })
  }
  return ''
}
