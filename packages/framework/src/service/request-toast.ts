import type { App } from 'vue'
import { t } from '@panova/framework/locales'
import { isRequestError, isSilentRequestError, toBizError } from '@panova/framework/service/request-error'
import { toast } from '@panova/ui/lib/toast'

/** 后端筛选错误中的节点路径前缀，提示用户前移除内部定位 */
const FILTER_PATH_MESSAGE = /^filter(?:\.children\[\d+\])*[：:]\s*/u

/**
 * 去掉高级筛选节点路径，只保留用户能处理的错误内容
 * @param message 待清理内部筛选路径的错误文案
 */
function sanitizeRequestErrorMessage(message: string) {
  return message.replace(FILTER_PATH_MESSAGE, '').trim()
}

/**
 * 统一提示请求错误，忽略取消及旧会话错误，相同文案不重复显示
 *
 * @param error 请求过程中捕获到的异常
 */
export function toastRequestError(error: unknown) {
  if (isSilentRequestError(error)) {
    return
  }

  let message = ''
  if (isRequestError(error)) {
    message = toBizError(error)?.message ?? t('http.networkError')
  }
  else if (error instanceof Error && error.constructor === Error) {
    message = error.message
  }

  const text = sanitizeRequestErrorMessage(message) || t('http.operationFailed')

  toast.error(text, { id: text })
}

/**
 * 提示调用方未捕获的错误
 * 请求错误和页面主动抛出的 `Error` 文案可以给用户看；TypeError 等程序错误交回调用方打印
 *
 * @param error 未被处理的异常
 * @returns 已作为用户可读错误处理时返回 true
 */
function toastUncaughtError(error: unknown): boolean {
  if (isSilentRequestError(error)) {
    return true
  }
  if (!(isRequestError(error) || (error instanceof Error && error.constructor === Error))) {
    return false
  }
  toastRequestError(error)
  return true
}

/**
 * 统一提示未捕获的 Vue 与 Promise 错误，需要自行处理时由调用方捕获
 *
 * @param app 应用根实例
 */
export function registerErrorToastFallback(app: App) {
  app.config.errorHandler = (error, _instance, info) => {
    if (!toastUncaughtError(error)) {
      console.error(`[Vue] 组件运行失败：${info}`, error)
    }
  }
  window.addEventListener('unhandledrejection', (event) => {
    if (toastUncaughtError(event.reason)) {
      event.preventDefault()
    }
  })
}
