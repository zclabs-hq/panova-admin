import type { LOG_RESULT } from '../generated'

/** 登录日志的结果取值，与 log_login 的 CHECK 约束一致，不含接口调用专用的 UNKNOWN、CANCELLED */
export type LogLoginResultValue = Exclude<LOG_RESULT, LOG_RESULT.UNKNOWN | LOG_RESULT.CANCELLED>
