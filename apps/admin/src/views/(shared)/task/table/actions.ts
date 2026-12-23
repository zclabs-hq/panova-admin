import type { DataTableRowAction } from '@panova/framework/components/data-table'
import type { I18nFn } from '@panova/framework/locales'
import type { SystemTaskResult } from '@panova/framework/service/api'
import { Download, Eye, RotateCw, X } from '@lucide/vue'
import { isTaskActive } from '@panova/framework/enums'
import { canDownloadTaskResult } from '@panova/framework/stores/background-task'

/** 我的任务表格行操作回调 */
export interface TaskRowActionOptions {
  /** 打开任务详情抽屉 */
  onInspect: (row: SystemTaskResult) => void
  /** 下载任务成品或错误文件 */
  onDownload: (row: SystemTaskResult) => void | Promise<void>
  /** 取消进行中的任务 */
  onCancel: (row: SystemTaskResult) => void | Promise<void>
  /** 判断当前任务是否支持重试 */
  canRetry: (row: SystemTaskResult) => boolean
  /** 重新提交失败或已取消的导出任务，上传任务只重传失败的文件 */
  onRetry: (row: SystemTaskResult) => void | Promise<void>
}

/**
 * 详情始终可用，下载、取消和重试分别按下载权限、任务状态和可重试条件显示
 *
 * @param t 国际化函数
 * @param options 行操作回调
 * @returns 行操作定义数组
 */
export function createMyTaskRowActions(
  t: I18nFn,
  options: TaskRowActionOptions,
): DataTableRowAction<SystemTaskResult>[] {
  return [
    {
      key: 'inspect',
      tip: t('task.detailAction'),
      icon: Eye,
      onClick: options.onInspect,
    },
    {
      key: 'download',
      tip: t('file.download'),
      icon: Download,
      hidden: row => !canDownloadTaskResult(row),
      onClick: row => options.onDownload(row),
    },
    {
      key: 'cancel',
      tip: t('common.cancel'),
      icon: X,
      destructive: true,
      hidden: row => !isTaskActive(row.status),
      onClick: row => options.onCancel(row),
    },
    {
      key: 'retry',
      tip: t('common.retry'),
      icon: RotateCw,
      hidden: row => !options.canRetry(row),
      onClick: row => options.onRetry(row),
    },
  ]
}
