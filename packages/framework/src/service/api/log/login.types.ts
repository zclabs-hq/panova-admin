import type { IMPERSONATION_STATUS, LoginDevice, LogLoginAction, LogLoginResultValue } from '@panova/framework/enums'
import type { PageParams } from '@panova/framework/service/types'
import type { LogRecord, LogSearchParams } from './query.types'

/** 登录日志分页记录，会话到期及撤销信息由后端从 context 提取为独立字段 */
export interface LogLoginResult extends LogRecord {
  /** 客户端 IP */
  clientIp: Nullable<string>
  /** 客户端 IP 归属地 */
  clientRegion: Nullable<string>

  /** 关联 sys_login_session.id */
  sessionId: Nullable<string>
  /** 事件主体用户 */
  userId: Nullable<string>
  /** 账号快照 */
  account: Nullable<string>
  /** 登录事件动作：LOGIN 登录 / LOGOUT 登出等 */
  action: LogLoginAction
  /** 执行结果：SUCCESS 成功 / REJECTED 拒绝 / FAILURE 失败 */
  result: LogLoginResultValue
  /** 错误码 */
  errorCode: Nullable<string>
  /** 浏览器或客户端标识 */
  userAgent: Nullable<string>
  /** 登录终端类型：WEB 网页 / MOBILE_APP 移动应用 / MINI_PROGRAM 小程序 / PDA_APP 手持终端 */
  loginDevice: Nullable<LoginDevice>
  /** 代入会话 ID；租户工作区不返回 */
  impersonationSessionId: Nullable<string>
  /** 代入时被代入成员的姓名，未代入时为空 */
  effectiveUserName: Nullable<string>
  /** 会话到期时间，Instant 字符串；登录和刷新时为新会话的到期时间，会话过期记录为原定的到期时间 */
  sessionExpiredAt: Nullable<string>
  /** 会话撤销原因 */
  revokeReason: Nullable<string>
  /** 顶替旧会话的新会话 ID */
  replacedBySessionId: Nullable<string>
  /** 被顶替会话的客户端 IP */
  replacedSessionClientIp: Nullable<string>
  /** 被顶替会话的创建时间，Instant 字符串 */
  replacedSessionCreatedAt: Nullable<string>
  /** 检测到令牌复用后撤销的会话数 */
  revokedSessionCount: Nullable<number>
  /** 代入会话的到期时间，Instant 字符串 */
  impersonationExpiredAt: Nullable<string>
  /** 代入结束时的状态 */
  impersonationEndStatus: Nullable<IMPERSONATION_STATUS>
  /** 上下文 jsonb 原文；租户工作区不含平台排查字段和已单独返回的字段 */
  context: Nullable<string>
}

/** 登录日志筛选条件，对应后端 `LogLoginQueryDTO`；空字符串表示未填写，后端按未传处理 */
export interface LogLoginSearchParams extends LogSearchParams {
  /** 按 account 右模糊匹配 */
  account?: string
  /** 按登录、刷新令牌等动作筛选 */
  action?: LogLoginAction
  /** 登录日志的结果 */
  result?: '' | LogLoginResultValue
}

/** 登录日志分页查询参数 */
export type LogLoginPageParams = LogLoginSearchParams & PageParams
