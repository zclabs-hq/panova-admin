import type { LogChangeKind } from '@panova/framework/enums'
import type { PageParams } from '@panova/framework/service/types'
import type { LogRecord, LogSearchParams } from './query.types'

/** 数据变更字段，before / after 保留原始 JSON 值，是否存在由 beforePresent / afterPresent 独立表示 */
export interface LogDataChangeField {
  /** 物理列名 */
  field: string
  /** 列注释，没有则回退列名 */
  label: string
  /** 变更前的值 */
  before: unknown
  /** 变更后的值 */
  after: unknown
  /** 值为脱敏结果时为 true */
  masked: Nullable<boolean>
  /** changes 里的 value_type */
  valueType: Nullable<string>
  /** p_old 整行快照是否存在；INSERT 为 false */
  beforePresent: Nullable<boolean>
  /** p_new 整行快照是否存在；DELETE 为 false */
  afterPresent: Nullable<boolean>
}

/**
 * 数据变更日志，对应后端 `LogDataChangeVO`
 * 分页、详情和行履历返回同一套字段，都带 `changes`
 */
export interface LogDataChangeResult extends LogRecord {
  /** 客户端 IP */
  clientIp: Nullable<string>
  /** 客户端 IP 归属地 */
  clientRegion: Nullable<string>

  /** 被变更的物理表 */
  tableName: string
  /** 被变更记录的主键文本；与日志自身的 id 不同 */
  rowId: string
  /** 变更类型：INSERT 新增 / UPDATE 更新 / DELETE 删除 */
  changeKind: LogChangeKind
  /** 发生变化的列 */
  changedFields: string[]
  /** 带列注释的字段级变更 */
  changes: LogDataChangeField[]
  /** 代入时被代入成员的姓名，未代入时为空 */
  effectiveUserName: Nullable<string>
  /** 上下文 jsonb 原文；租户工作区不含平台排查字段和已单独返回的字段 */
  context: Nullable<string>
}

/** 数据变更筛选条件，对应后端 `LogDataChangeQueryDTO`；空字符串表示未填写，后端按未传处理 */
export type LogDataChangeSearchParams = LogSearchParams & Partial<Pick<LogDataChangeResult, 'tableName' | 'rowId'>>

/** 数据变更分页查询参数 */
export type LogDataChangePageParams = LogDataChangeSearchParams & PageParams
