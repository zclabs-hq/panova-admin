import type { LogSource, OperationType } from '@panova/framework/enums'
import type { PageParams } from '@panova/framework/service/types'
import type { InstantRange } from './query.types'

/** 单据字段变更，before / after 保留原始 JSON 值，是否存在由 beforePresent / afterPresent 独立表示 */
export interface OperationFieldChangeResult {
  /** 驼峰属性名，由后端从列名转换 */
  field: string
  /** 值类型，取自数据变更的 value_type */
  valueType: Nullable<string>
  /** 修改前的值 */
  before: unknown
  /** 修改后的值 */
  after: unknown
  /** 修改前整行是否存在；创建时为 false */
  beforePresent: Nullable<boolean>
  /** 修改后整行是否存在；删除时为 false */
  afterPresent: Nullable<boolean>
  /** 值为脱敏结果时为 true */
  masked: Nullable<boolean>
}

/** 同一次请求中其他数据的变更数量，对应后端 `LogOperationRelatedChangeVO`；只校验了本单据权限，所以不带取值 */
export interface OperationRelatedChangeResult {
  /** 物理表名 */
  tableName: string
  /** 变更的行数 */
  rowCount: number
}

/** 附件类操作在 `extra.files` 中记录的文件 */
export interface OperationAttachmentFile {
  /** 文件 ID */
  id: string
  /** 文件名 */
  name: string
}

/** 单据的一条操作记录，对应后端 `LogOperationHistoryVO`；未经系统的直接修改也按此结构返回 */
export interface OperationHistoryResult {
  /** 操作日志 ID；直接修改时为数据变更日志 ID */
  id: string
  /** 操作类型；直接修改按变更类型对应到创建、修改、删除 */
  operationType: OperationType
  /** 来源；`DATABASE` 表示未经系统的直接修改 */
  source: LogSource
  /** 后端记录的操作内容，用作标题；直接修改时为空 */
  content: Nullable<string>
  /** 操作原因或意见 */
  reason: Nullable<string>
  /** 操作时间，Instant 字符串 */
  occurredAt: string
  /** 操作人姓名快照；代入时为真实操作人，直接修改为空 */
  actorName: Nullable<string>
  /** 代入时被代入成员的姓名；未代入或直接修改为空 */
  effectiveUserName: Nullable<string>
  /** 操作附加数据，附件类为 `{ files: [{ id, name }] }` */
  extra: Record<string, unknown>
  /** 本单据被修改的字段 */
  changes: OperationFieldChangeResult[]
  /** 同一次请求中其他数据的变更数量 */
  relatedChanges: OperationRelatedChangeResult[]
}

/** 单据操作记录查询；单据 ID 由接口函数带上 */
export interface OperationHistoryParams extends PageParams {
  /** 记录时间的半开范围；不传时后端取最近 90 天 */
  recordedAt?: InstantRange
  /** 操作类型，不传或为空时不限 */
  operationTypes?: OperationType[]
}

/** 触发操作的接口请求，对应后端 `LogOperationRequestVO`；接口日志过期后只有时间和来自数据变更的 IP */
export interface OperationRequestResult {
  /** HTTP 方法 */
  method: Nullable<string>
  /** 匹配的接口路由 */
  route: Nullable<string>
  /** HTTP 状态码 */
  httpStatus: Nullable<number>
  /** 接口调用结果 */
  result: Nullable<string>
  /** 请求处理耗时，毫秒 */
  durationMs: Nullable<number>
  /** 客户端 IP；附件类操作在接口日志过期后为空 */
  clientIp: Nullable<string>
  /** IP 归属地 */
  clientRegion: Nullable<string>
  /** 请求结束时间；接口日志过期时为操作时间 */
  occurredAt: string
  /** 接口日志是否已过保留期 */
  expired: boolean
}
