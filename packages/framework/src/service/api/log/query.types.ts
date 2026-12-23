import type { LogSource } from '@panova/framework/enums'
import type { InstantRange } from '@panova/framework/service/types'

export type { InstantRange }

/**
 * 五类日志共有的身份、来源和追踪字段
 * `tenantId` / `actorId` 在后端为 Long 类型，接口返回字符串
 */
export interface LogRecord {
  /** UUIDv7 */
  id: string
  /** 事件发生时间，Instant 字符串 */
  occurredAt: string
  /** 形成记录时间，Instant 字符串 */
  recordedAt: string
  /** 一次执行的关联键 */
  traceId: Nullable<string>
  /** 归属租户，装箱 Long */
  tenantId: Nullable<string>
  /** 真实操作人，装箱 Long */
  actorId: Nullable<string>
  /** 操作人姓名快照 */
  actorName: Nullable<string>
  /** WEB / API / JOB 等 */
  source: LogSource
}

/** 单行履历接口必须显式携带的半开 UTC 时间范围 */
export interface LogTimeRangeParams {
  /** 按 recorded_at 过滤的半开时间范围，[开始, 结束) */
  recordedAt: InstantRange
}

/** 五类分页查询共有的条件；不传 `recordedAt` 时后端按近 7 天查询 */
export interface LogSearchParams extends Partial<LogTimeRangeParams> {
  /** 按 trace_id 精确匹配 */
  traceId?: string
}
