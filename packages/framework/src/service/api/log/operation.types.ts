import type { PageParams } from '@panova/framework/service/types'
import type { LogRecord, LogSearchParams } from './query.types'

/** 业务主动记录的操作，列表不加载执行上下文 */
export interface LogOperationResult extends LogRecord {
  /** 业务对象 ID */
  bizId: Nullable<string>
  /** 业务单号 */
  bizNo: Nullable<string>
  /** 操作内容 */
  content: string
  /** 操作原因或意见 */
  reason: Nullable<string>
  /** 关联的入站接口日志 ID */
  apiLogId: Nullable<string>
}

/** 操作详情包含执行上下文 */
export interface LogOperationDetailResult extends LogOperationResult {
  /** 代入时被代入成员的姓名，未代入时为空 */
  effectiveUserName: Nullable<string>
  /** 执行上下文 jsonb 原文；租户工作区不含平台排查字段和已单独返回的字段 */
  context: Nullable<string>
}

/** 操作查询，业务对象 ID 与单号精确匹配 */
export type LogOperationSearchParams = LogSearchParams & Partial<Pick<LogOperationResult, 'content'>> & {
  bizNo?: string
  apiLogId?: string
}

/** 操作日志分页查询参数 */
export type LogOperationPageParams = LogOperationSearchParams & PageParams
