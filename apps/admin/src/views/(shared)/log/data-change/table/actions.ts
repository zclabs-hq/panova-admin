import type { DataTableRowAction } from '@panova/framework/components/data-table'
import type { I18nFn } from '@panova/framework/locales'
import type { LogDataChangeResult } from '@panova/framework/service/api'
import { Eye } from '@lucide/vue'

/** 数据变更日志行操作的配置 */
export interface LogDataChangeRowActionOptions {
  /** 打开目标数据变更日志详情的回调 */
  onView: (row: LogDataChangeResult) => void
  /** 当前身份是否允许查看详情 */
  canView: () => boolean
}

/**
 * 有详情权限时显示查看入口，打开和加载记录由页面处理
 * @param t 当前语言的翻译函数
 * @param options 行操作配置
 */
export function createLogDataChangeRowActions(
  t: I18nFn,
  options: LogDataChangeRowActionOptions,
): DataTableRowAction<LogDataChangeResult>[] {
  return [
    {
      key: 'view',
      tip: t('common.view'),
      icon: Eye,
      /** 当前账号不能查看详情时隐藏入口 */
      hidden: () => !options.canView(),
      onClick: options.onView,
    },
  ]
}
