import type { LocalDateRange } from '@panova/framework/lib/dayjs'
import type { I18nFn } from '@panova/framework/locales'
import type { SystemTaskResult, TaskCategory, TaskMineParams } from '@panova/framework/service/api'
import type { PageParams } from '@panova/framework/service/types'
import { TASK_STATUS } from '@panova/framework/enums'
import { toHalfOpenDateInstantRange } from '@panova/framework/lib/dayjs'
import { toEnumSearchValue } from '@panova/framework/lib/form'
import { isEnumValue, toOptionalText } from '@panova/utils/value'

/** “我的任务”页的筛选条件，保留表单中的空值和本地日期 */
export interface MyTaskSearchFields {
  /** 任务分类页签 */
  category: TaskCategory
  /** 状态筛选，空字符串表示不限 */
  status: TASK_STATUS | ''
  /** 关键词（标题、单号或文件名） */
  keyword: string
  /** 任务创建日期范围，按本地日期填写 */
  dateRange: Nullable<LocalDateRange>
}

/** 支持的后台任务分类顺序 */
export const TASK_CATEGORY_VALUES: readonly TaskCategory[] = Object.freeze([
  'ALL',
  'IMPORT',
  'DOCUMENT',
  'DATASET',
  'ATTACHMENT',
])

/**
 * 将页签值转为任务分类，无法识别时查询全部分类
 *
 * @param value 控件回传值
 * @returns 合法的任务分类
 */
export function toTaskCategory(value: unknown): TaskCategory {
  return TASK_CATEGORY_VALUES.find(category => category === value) ?? 'ALL'
}

/**
 * 将下拉选项转为任务状态，空字符串表示不限
 *
 * @param value 选择器回传的原始值
 * @returns 合法任务状态或空字符串（不限）
 */
export function toTaskStatusSearchValue(value: unknown): TASK_STATUS | '' {
  return toEnumSearchValue(
    String(value ?? '').trim(),
    (text): text is TASK_STATUS => isEnumValue(TASK_STATUS, text),
  )
}

/**
 * 按创建时间查询本人的任务，清空日期后可查看全部历史任务
 *
 * @param params 分页参数与筛选草稿
 * @returns 后端 `/sys/task/mine` 请求参数
 */
export function toTaskMineParams(params: PageParams & MyTaskSearchFields): TaskMineParams {
  return {
    pageNo: params.pageNo,
    pageSize: params.pageSize,
    category: params.category === 'ALL'
      ? undefined
      : params.category,
    status: params.status === ''
      ? undefined
      : params.status,
    keyword: toOptionalText(params.keyword),
    includeHistory: true,
    createdAt: toHalfOpenDateInstantRange(params.dateRange),
  }
}

/**
 * 格式化任务列表结果列的摘要文案
 *
 * @param task 后台任务记录
 * @param statusLabel 翻译后的状态名称
 * @param t 翻译函数
 * @returns 结果摘要文本
 */
export function formatTaskResultSummary(
  task: SystemTaskResult,
  statusLabel: string,
  t: I18nFn,
): string {
  if (task.status === TASK_STATUS.FAILED && task.errorMessage) {
    return task.errorMessage
  }
  if (task.succeeded + task.failed === 0) {
    return statusLabel
  }
  return task.failed > 0
    ? t('task.panel.resultWithFailed', { succeeded: task.succeeded, failed: task.failed })
    : t('task.panel.result', { succeeded: task.succeeded })
}
