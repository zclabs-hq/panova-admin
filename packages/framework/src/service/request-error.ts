import type { ApiResult } from './types'
import { RESULT_CODE } from '@panova/framework/enums'
import { t } from '@panova/framework/locales'
import { isAxiosError, isCancel } from 'axios'

// 请求失败的错误模型：业务错误、按业务码分组、重试与是否提示的判断

/** access token 可通过后台刷新恢复的业务码 */
export const REFRESHABLE_CODES = new Set<number>([
  RESULT_CODE.ACCESS_TOKEN_EXPIRED,
  RESULT_CODE.ACCESS_TOKEN_INVALID,
])

/** 无法刷新恢复，需要结束登录的业务码 */
export const AUTH_TERMINAL_CODES = new Set<number>([
  RESULT_CODE.UNAUTHORIZED,
  RESULT_CODE.SESSION_NOT_FOUND,
  RESULT_CODE.ACCESS_TOKEN_FORMAT_INVALID,
  RESULT_CODE.REFRESH_TOKEN_INVALID,
  RESULT_CODE.ACCOUNT_DISABLED,
  RESULT_CODE.SESSION_KICKED,
  RESULT_CODE.SESSION_REPLACED,
])

/**
 * 40300～40399 表示权限不足，只提示错误，仍保持登录
 *
 * @param code 要匹配的业务错误码
 * @returns 属于权限不足的错误码时返回 true
 */
function isForbiddenCode(code: number) {
  return code >= 40300 && code < 40400
}

/**
 * 判断请求错误是否为权限不足，抽屉和页面据此显示无权限占位，不把失败当成空数据
 *
 * @param error 请求抛出的任意错误
 * @returns 属于权限不足的业务错误时返回 true
 */
export function isForbiddenError(error: unknown): boolean {
  return error instanceof BizError && isForbiddenCode(error.code)
}

interface BizErrorOptions {
  /** 是否交给 `TanStack Query` 自动重试，例如服务器或网络异常 */
  retryable?: boolean
}

/** 后端业务失败时抛出的错误 */
export class BizError extends Error {
  code: number
  retryable: boolean

  /**
   * 记录业务错误码及重试策略
   * @param message 后端错误文案或客户端整理后的提示
   * @param code 后端业务错误码
   * @param options 自动重试策略
   */
  constructor(message: string, code: number, options: BizErrorOptions = {}) {
    super(message)
    this.name = 'BizError'
    this.code = code
    this.retryable = options.retryable ?? false
  }
}

/**
 * 只有服务器或网络异常才交给 `TanStack Query` 自动重试
 *
 * @param error 请求过程中捕获到的异常
 * @returns 服务器或网络异常返回 true，其他错误返回 false
 */
export function isRetryableRequestError(error: unknown): boolean {
  // 取消也是没有响应的 Axios 错误，要先排除；旧身份的请求同样按取消结束
  if (isCancel(error)) {
    return false
  }
  if (error instanceof BizError) {
    return error.retryable
  }

  // 对没有经过拦截器的 Axios 错误再判断一次：网络、超时和服务器 5xx 错误都可以重试
  if (isAxiosError(error)) {
    return !error.response || error.response.status >= 500
  }

  return false
}

/**
 * 判断异常是否来自接口请求（业务错误、Axios 异常或取消错误）
 * 请求失败属于交互结果而非组件渲染崩溃，错误边界不拦截此类异常，交由调用方或全局提示处理
 *
 * @param error 捕获到的任意异常
 * @returns 属于接口请求异常时返回 true
 */
export function isRequestError(error: unknown): boolean {
  return isCancel(error) || error instanceof BizError || isAxiosError(error)
}

/**
 * 判断请求错误是否不再提示：取消和旧身份的请求都以取消结束，已经没有意义；会话结束时 auth store 已经提示过
 *
 * @param error 请求过程中捕获到的异常
 * @returns 不需要提示用户时返回 true
 */
export function isSilentRequestError(error: unknown): boolean {
  if (isCancel(error)) {
    return true
  }

  // 登录类错误码到达调用方时，请求层已经结束会话
  return error instanceof BizError
    && (AUTH_TERMINAL_CODES.has(error.code) || REFRESHABLE_CODES.has(error.code))
}

/**
 * 后端未提供 message 时，按业务码选择默认文案
 *
 * @param code 要匹配的业务错误码
 * @returns 当前错误码对应的默认提示文案
 */
function getBusinessFallbackMessage(code: number): string {
  if (code === RESULT_CODE.CONCURRENT_UPDATE) {
    return t('http.concurrentUpdate')
  }

  if (code === RESULT_CODE.INTERNAL_ERROR) {
    return t('http.serverError')
  }

  if (isForbiddenCode(code)) {
    return t('http.forbidden')
  }

  if (AUTH_TERMINAL_CODES.has(code)) {
    return t('auth.sessionExpired')
  }

  return t('http.operationFailed')
}

/**
 * 把后端失败结果转为 BizError，并补齐重试策略
 *
 * @param data 后端返回的状态码和提示文案
 * @returns 带业务码和重试策略的错误对象
 */
export function createBizError(data?: ApiResult): BizError {
  const code = data?.code ?? 0

  const message = typeof data?.code === 'number' && typeof data.message === 'string'
    ? data.message.trim()
    : ''

  return new BizError(message.length > 0
    ? message
    : getBusinessFallbackMessage(code), code, {
    // 只有服务器内部错误可以重试
    retryable: code === RESULT_CODE.INTERNAL_ERROR,
  })
}

/**
 * 尝试从未知异常中提取业务错误
 *
 * @param error 调用链里捕获到的未知异常
 * @returns 已有或转换出的业务错误；无法识别时返回 undefined
 */
export function toBizError(error: unknown): BizError | undefined {
  if (error instanceof BizError) {
    return error
  }

  if (isAxiosError<ApiResult>(error) && error.response?.data) {
    return createBizError(error.response.data)
  }

  return undefined
}
