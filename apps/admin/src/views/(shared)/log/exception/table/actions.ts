import type { DataTableRowAction } from '@panova/framework/components/data-table'
import type { I18nFn } from '@panova/framework/locales'
import type { LogExceptionGroupResult, LogExceptionResult } from '@panova/framework/service/api'
import { Eye, List } from '@lucide/vue'

/** 逐条异常日志行操作的配置 */
export interface LogExceptionRowActionOptions {
  /** 打开目标异常日志详情的回调 */
  onView: (row: LogExceptionResult) => void
  /** 当前身份是否允许查看详情 */
  canView: () => boolean
}

/**
 * 有详情权限时显示查看入口，打开和加载记录由页面处理
 * @param t 当前语言的翻译函数
 * @param options 行操作配置
 */
export function createLogExceptionRowActions(
  t: I18nFn,
  options: LogExceptionRowActionOptions,
): DataTableRowAction<LogExceptionResult>[] {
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

/** 异常分组行操作的配置 */
export interface LogExceptionGroupRowActionOptions {
  /** 打开最近一次异常日志详情的回调 */
  onView: (row: LogExceptionGroupResult) => void
  /** 切换到该异常分组下明细记录的回调 */
  onRecords: (row: LogExceptionGroupResult) => void
  /** 当前身份是否允许查看详情 */
  canView: () => boolean
}

/**
 * 分组的查看打开最近一次异常的详情；全部记录另设入口切到逐条列表
 * @param t 当前语言的翻译函数
 * @param options 行操作配置
 */
export function createLogExceptionGroupRowActions(
  t: I18nFn,
  options: LogExceptionGroupRowActionOptions,
): DataTableRowAction<LogExceptionGroupResult>[] {
  return [
    {
      key: 'view',
      tip: t('page.log.exception.viewLatest'),
      icon: Eye,
      hidden: row => !row.latestId || !options.canView(),
      onClick: options.onView,
    },
    {
      key: 'records',
      tip: t('page.log.exception.viewRecords'),
      icon: List,
      onClick: options.onRecords,
    },
  ]
}
