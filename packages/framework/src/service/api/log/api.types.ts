import type { LogApiDirection, LogResult } from '@panova/framework/enums'
import type { PageParams } from '@panova/framework/service/types'
import type { LogRecord, LogSearchParams } from './query.types'

/** 接口日志列表行，对应后端 `LogApiVO`；列表无头、无正文、无 `capture` */
export interface LogApiResult extends LogRecord {
  /** 接口名称 */
  actionName: Nullable<string>
  /** 接口权限码列表 */
  permissionCodes: string[]
  /** 客户端 IP */
  clientIp: Nullable<string>
  /** 客户端 IP 归属地 */
  clientRegion: Nullable<string>

  /** 请求方向：INBOUND 入站 / OUTBOUND 出站 */
  direction: LogApiDirection
  /** 调用开始时间 */
  startedAt: Nullable<string>
  /** GET / POST 等 */
  method: Nullable<string>
  /** 请求路径，不含查询串 */
  path: Nullable<string>
  /** 入站路由模板 */
  route: Nullable<string>
  /** 出站对端 */
  peer: Nullable<string>
  /** HTTP 状态码 */
  httpStatus: Nullable<number>
  /** 业务响应码 */
  bizCode: Nullable<string>
  /** 执行结果：SUCCESS 成功 / REJECTED 拒绝 / FAILURE 失败 / UNKNOWN 未知 / CANCELLED 取消 */
  result: LogResult
  /** 处理耗时毫秒 */
  durationMs: Nullable<number>
}

/**
 * 接口日志详情，正文需单独请求 /body，未加载时为空串或 null
 * 头、查询参数、采集元数据及正文均保留原始字符串
 */
export interface LogApiDetailResult extends LogApiResult {
  /** 代入时被代入成员的姓名，未代入时为空 */
  effectiveUserName: Nullable<string>
  /** 执行上下文 */
  context: Nullable<string>
  /** 白名单请求头 jsonb 原文 */
  requestHeaders: Nullable<string>
  /** 查询参数 jsonb 原文 */
  queryParams: Nullable<string>
  /** 脱敏后的请求正文；详情未加载，实测为空串，兼容 null */
  requestBody: Nullable<string>
  /** 白名单响应头 jsonb 原文 */
  responseHeaders: Nullable<string>
  /** 脱敏后的响应正文；详情未加载，实测为空串，兼容 null */
  responseBody: Nullable<string>
  /** 采集元数据 jsonb 原文，解析后是 snake_case */
  capture: Nullable<string>
}

/** 接口日志筛选条件，对应后端 `LogApiQueryDTO`；空字符串表示未填写，后端按未传处理 */
export interface LogApiSearchParams extends LogSearchParams {
  actionName?: string
  /** 日志执行结果 */
  result?: '' | LogResult
}

/** 接口日志分页查询参数 */
export type LogApiPageParams = LogApiSearchParams & PageParams
