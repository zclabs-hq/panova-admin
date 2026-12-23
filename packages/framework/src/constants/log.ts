import type { LocalDateRangePreset } from '@panova/framework/lib/dayjs'

/** 一次日志查询允许覆盖的最大实际天数，日志页与业务页的时间范围上限共用 */
export const LOG_RANGE_MAX_DAYS = 90

/** 日志时间范围的快捷项，跨度都不超过 LOG_RANGE_MAX_DAYS，日志页与操作记录共用 */
export const LOG_RANGE_PRESET_KEYS: readonly LocalDateRangePreset[] = Object.freeze([
  'today',
  'yesterday',
  'thisWeek',
  'lastWeek',
  'last7Days',
  'last14Days',
  'last30Days',
  'thisMonth',
  'lastMonth',
  'last90Days',
])

/** 操作日志页路由名在列表页路由名后追加的后缀，路由转换和列表页的抽屉共用 */
export const OPERATION_LOG_ROUTE_SUFFIX = '-OperationLog'

/** 操作日志页路径在 `列表路径/:id` 后追加的一段 */
export const OPERATION_LOG_PATH_SEGMENT = 'operation-log'

/** 操作日志页地址中选中操作的查询参数，抽屉跳转和“复制链接”共用 */
export const OPERATION_LOG_SELECTED_QUERY = 'operation'
