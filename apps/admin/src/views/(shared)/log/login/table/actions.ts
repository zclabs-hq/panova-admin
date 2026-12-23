import type { DataTableRowAction } from '@panova/framework/components/data-table'
import type { I18nFn } from '@panova/framework/locales'
import type { LogLoginResult } from '@panova/framework/service/api'
import { Eye } from '@lucide/vue'

/** 登录日志行操作的配置 */
export interface LogLoginRowActionOptions {
  /** 打开目标登录日志详情的回调 */
  onView: (row: LogLoginResult) => void
}

/**
 * 查看登录记录直接使用列表内容，无需额外的详情请求
 * @param t 当前语言的翻译函数
 * @param options 行操作配置
 */
export function createLogLoginRowActions(
  t: I18nFn,
  options: LogLoginRowActionOptions,
): DataTableRowAction<LogLoginResult>[] {
  return [
    {
      key: 'view',
      tip: t('common.view'),
      icon: Eye,
      onClick: options.onView,
    },
  ]
}
