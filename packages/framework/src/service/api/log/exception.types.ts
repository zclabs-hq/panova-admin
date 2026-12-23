import type { LogExceptionType } from '@panova/framework/enums'
import type { PageParams } from '@panova/framework/service/types'
import type { LogRecord, LogSearchParams } from './query.types'

/** 异常日志列表行，对应后端 `LogExceptionVO`；列表无堆栈、无 `context` */
export interface LogExceptionResult extends LogRecord {
  /** 客户端 IP */
  clientIp: Nullable<string>
  /** 客户端 IP 归属地 */
  clientRegion: Nullable<string>

  /** 权限码第一段或 infrastructure */
  module: Nullable<string>
  /** DEPENDENCY / BUG / BUSINESS 等 */
  exceptionType: LogExceptionType
  /** 错误码 */
  errorCode: Nullable<string>
  /** 异常类全名 */
  exceptionClass: Nullable<string>
  /** 根因异常类全名 */
  rootClass: Nullable<string>
  /** 脱敏后的异常消息 */
  message: Nullable<string>
  /** 问题指纹 */
  fingerprint: Nullable<string>
}

/** 异常日志详情，堆栈需单独请求 /stack，未加载时为空串或 null */
export interface LogExceptionDetailResult extends LogExceptionResult {
  /** 异常堆栈；详情未加载，实测为空串，兼容 null */
  stackTrace: Nullable<string>
  /** 代入时被代入成员的姓名，未代入时为空 */
  effectiveUserName: Nullable<string>
  /** 上下文 jsonb 原文 */
  context: Nullable<string>
}

/**
 * 异常聚合行，对应后端 `LogExceptionGroupVO`
 * `occurrences` 在后端为 Long 类型，接口返回字符串
 */
export interface LogExceptionGroupResult {
  /** 用于关联同类异常的完整指纹 */
  fingerprint: string
  /** 异常分类 */
  exceptionType: LogExceptionType
  /** 异常类名 */
  exceptionClass: Nullable<string>
  /** 所属业务模块 */
  module: Nullable<string>
  /** 时间范围内的出现次数，装箱 Long */
  occurrences: string
  /** 时间范围内最早的 occurred_at */
  firstSeen: string
  /** 时间范围内最晚的 occurred_at */
  lastSeen: string
  /** 组内最近一次异常的消息，与 latestId 取自同一条记录 */
  latestMessage: Nullable<string>
  /** 组内最近一次异常的主键 */
  latestId: Nullable<string>
}

/** 异常日志筛选条件，对应后端 `LogExceptionQueryDTO`；空字符串表示未填写，后端按未传处理 */
export interface LogExceptionSearchParams extends LogSearchParams {
  /** 异常分类 */
  exceptionType?: '' | LogExceptionType
  /** 按 exception_class 右模糊匹配 */
  exceptionClass?: string
  /** 用于关联同类异常的完整指纹 */
  fingerprint?: string
}

/** 异常日志分页与聚合查询参数 */
export type LogExceptionPageParams = LogExceptionSearchParams & PageParams
