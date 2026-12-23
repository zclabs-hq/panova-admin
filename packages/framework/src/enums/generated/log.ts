// 由 pnpm enums:sync 根据后端 @ContractEnum 枚举生成，不要手改

/** 同后端 LogApiDirection，字典 log_api_direction */
export enum LOG_API_DIRECTION {
  INBOUND = 'INBOUND',
  OUTBOUND = 'OUTBOUND',
}

/** LOG_API_DIRECTION 的取值 */
export type LogApiDirection = `${LOG_API_DIRECTION}`

/** 同后端 LogChangeKind，字典 log_change_kind */
export enum LOG_CHANGE_KIND {
  INSERT = 'INSERT',
  UPDATE = 'UPDATE',
  DELETE = 'DELETE',
}

/** LOG_CHANGE_KIND 的取值 */
export type LogChangeKind = `${LOG_CHANGE_KIND}`

/** 同后端 LogExceptionType，字典 log_exception_type */
export enum LOG_EXCEPTION_TYPE {
  DEPENDENCY = 'DEPENDENCY',
  BUG = 'BUG',
  UNEXPECTED = 'UNEXPECTED',
  AUTHENTICATION = 'AUTHENTICATION',
  AUTHORIZATION = 'AUTHORIZATION',
  BUSINESS = 'BUSINESS',
  VALIDATION = 'VALIDATION',
}

/** LOG_EXCEPTION_TYPE 的取值 */
export type LogExceptionType = `${LOG_EXCEPTION_TYPE}`

/** 同后端 LogLoginAction，字典 log_login_action */
export enum LOG_LOGIN_ACTION {
  LOGIN = 'LOGIN',
  REFRESH = 'REFRESH',
  SWITCH_TENANT = 'SWITCH_TENANT',
  LOGOUT = 'LOGOUT',
  REVOKE = 'REVOKE',
  EXPIRE = 'EXPIRE',
  TOKEN_REUSE = 'TOKEN_REUSE',
  IMPERSONATE_START = 'IMPERSONATE_START',
  IMPERSONATE_END = 'IMPERSONATE_END',
}

/** LOG_LOGIN_ACTION 的取值 */
export type LogLoginAction = `${LOG_LOGIN_ACTION}`

/** 同后端 LogResult，字典 log_result */
export enum LOG_RESULT {
  SUCCESS = 'SUCCESS',
  REJECTED = 'REJECTED',
  FAILURE = 'FAILURE',
  UNKNOWN = 'UNKNOWN',
  CANCELLED = 'CANCELLED',
}

/** LOG_RESULT 的取值 */
export type LogResult = `${LOG_RESULT}`
