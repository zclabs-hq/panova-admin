import type {
  AxiosError,
  AxiosRequestConfig,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from 'axios'
import type { ApiResult, FileBlobResult } from './types'
import { appEnv } from '@panova/framework/config/env'
import { ROUTE_PATH, STORAGE_KEY } from '@panova/framework/constants'
import { authSessionStorage } from '@panova/framework/lib/auth-session-storage'
import { rememberedRefreshToken } from '@panova/framework/lib/remembered-session'
import i18n, { t } from '@panova/framework/locales'
import router from '@panova/framework/router'
import { generateUuid } from '@panova/utils/crypto'
import { parseContentDispositionFileName } from '@panova/utils/file'
import { isObject } from '@panova/utils/object'
import { CanceledError, create, isAxiosError, isCancel } from 'axios'
import { ensureCurrentAuthRequestRevision, peekAuthRequestRevision } from './auth-request-revision'
import {
  AUTH_TERMINAL_CODES,
  BizError,
  createBizError,
  isRetryableRequestError,
  REFRESHABLE_CODES,
  toBizError,
} from './request-error'
import { getRefreshedToken, REFRESH_TOKEN_PATH } from './token-refresh'

// 全站唯一的请求实例：带凭证发请求，按业务码分流登录失效、凭证刷新和普通失败
// 身份切换期间由全屏遮罩挡住旧页面的操作，请求层只按登录状态版本号丢弃旧身份的响应

export { isCancel } from 'axios'

/** 原件上传、读取和生成的默认超时，避免沿用普通 JSON 请求的短时限 */
export const FILE_TRANSFER_TIMEOUT_MS = 120_000

/** 普通 JSON 请求的超时 */
const REQUEST_TIMEOUT_MS = 15_000

/** 二进制错误正文的解析上限，避免异常响应占用过多内存 */
const BINARY_ERROR_MAX_BYTES = 64 * 1024

/** 幂等防重请求头名，与后端 @Idempotent TOKEN 模式保持一致 */
export const IDEMPOTENCY_KEY_HEADER = 'X-Idempotency-Key'

/** 扩展请求配置，支持按需携带幂等防重请求头 */
export interface HttpRequestConfig extends AxiosRequestConfig {
  /** 幂等防重键：传 `'auto'` 时自动生成随机 UUID，传自定义字符串时原样写入 `X-Idempotency-Key` */
  idempotencyKey?: string | 'auto'
}

interface AuthRetryRequestConfig extends InternalAxiosRequestConfig, Pick<HttpRequestConfig, 'idempotencyKey'> {
  /** 标记这个请求已经刷新过凭证，避免重新发送后再次刷新 */
  hasRetriedRefreshToken?: boolean
  /** 请求所属的登录状态版本号，防止旧响应修改新会话 */
  authRequestRevision?: number
}

/** 全站唯一请求实例 */
const instance = create({
  baseURL: appEnv.VITE_APP_BASE_API,
  timeout: REQUEST_TIMEOUT_MS,
  headers: {
    'Content-Type': 'application/json',
  },
})

interface SessionTerminationTask {
  revision: number
  promise: Promise<void>
}

// 同一上下文只执行一次退出收尾，新身份不等待旧任务
let sessionTerminationTask: Nullable<SessionTerminationTask> = null
// 由 auth store 注册回调，避免 request → service/api → auth store 循环依赖
type SessionTerminationCallback = (message: string) => Promise<void> | void

let sessionTerminationCallback: Nullable<SessionTerminationCallback> = null

/**
 * 注册会话被强制下线或凭证过期后的清理流程
 * @param callback 会话终止时执行的清理回调
 */
export function registerSessionTerminationCallback(callback: SessionTerminationCallback) {
  sessionTerminationCallback = callback
}

/**
 * 同一登录上下文只执行一次退出收尾；等待收尾的请求最终仍抛出各自错误
 *
 * @param error 导致本次登录无法继续的业务错误
 * @param revision 准备终止会话的请求所属登录状态版本号
 */
function terminateSession(error: BizError, revision: number): Promise<never> {
  if (revision !== peekAuthRequestRevision()) {
    return Promise.reject(new CanceledError())
  }

  if (sessionTerminationTask?.revision !== revision) {
    const promise = runSessionTermination(error).finally(() => {
      if (sessionTerminationTask?.promise === promise) {
        sessionTerminationTask = null
      }
    })

    sessionTerminationTask = { revision, promise }
  }

  return sessionTerminationTask.promise.then(() => Promise.reject(error))
}

/**
 * 执行 auth store 注册的退出流程；尚未注册时直接清凭证并返回登录页
 *
 * @param error 触发退出收尾的业务错误
 */
async function runSessionTermination(error: BizError): Promise<void> {
  if (sessionTerminationCallback) {
    await sessionTerminationCallback(error.message)
    return
  }

  rememberedRefreshToken.clear()
  authSessionStorage.remove(STORAGE_KEY.TOKEN, STORAGE_KEY.REFRESH_TOKEN)
  await router.replace(ROUTE_PATH.LOGIN)
}

// 所有业务请求都带当前凭证和界面语言
instance.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const authConfig: AuthRetryRequestConfig = config

    if (authConfig.authRequestRevision == null) {
      authConfig.authRequestRevision = peekAuthRequestRevision()
    }
    else {
      ensureCurrentAuthRequestRevision(authConfig.authRequestRevision)
    }

    const token = authSessionStorage.get(STORAGE_KEY.TOKEN)

    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    config.headers['Accept-Language'] = i18n.global.locale.value

    if (authConfig.idempotencyKey) {
      const hasIdempotencyKey = typeof config.headers.has === 'function'
        ? config.headers.has(IDEMPOTENCY_KEY_HEADER)
        : Boolean(config.headers[IDEMPOTENCY_KEY_HEADER])

      if (!hasIdempotencyKey) {
        const value = authConfig.idempotencyKey === 'auto'
          ? generateUuid()
          : authConfig.idempotencyKey

        if (typeof config.headers.set === 'function') {
          config.headers.set(IDEMPOTENCY_KEY_HEADER, value)
        }
        else {
          config.headers[IDEMPOTENCY_KEY_HEADER] = value
        }
      }
    }
    return config
  },
  (error: AxiosError) => {
    return Promise.reject(error)
  },
)

/** 处理接口响应，业务失败交给 handleBusinessFailure，网络或超时错误包装为可重试错误 */
instance.interceptors.response.use(
  async (response: AxiosResponse<ApiResult>) => {
    const authConfig: AuthRetryRequestConfig = response.config

    if (authConfig.authRequestRevision !== peekAuthRequestRevision()) {
      return Promise.reject(new CanceledError())
    }
    if (response.data instanceof Blob) {
      // 成功返回的文件带 Content-Disposition，即使是 JSON 文件也按原件返回；不带文件头的 JSON 正文才是业务错误
      if (!response.data.type.includes('json') || hasFileDisposition(response))
        return response
      response.data = await parseBinaryError(response.data)
      ensureCurrentAuthRequestRevision(authConfig.authRequestRevision ?? peekAuthRequestRevision())
    }
    if (response.data.success) {
      return response
    }
    return handleBusinessFailure(response.data, response.config)
  },
  async (error: unknown) => {
    if (isCancel(error)) {
      return Promise.reject(error)
    }
    if (error instanceof BizError) {
      return Promise.reject(error)
    }
    if (!isAxiosError<ApiResult>(error)) {
      return Promise.reject(error)
    }

    const authConfig: AuthRetryRequestConfig | undefined = error.config

    if (
      authConfig?.authRequestRevision != null
      && authConfig.authRequestRevision !== peekAuthRequestRevision()
    ) {
      return Promise.reject(new CanceledError())
    }
    if (error.response?.data instanceof Blob) {
      error.response.data = await parseBinaryError(error.response.data)
    }
    if (error.response?.data) {
      return handleBusinessFailure(error.response.data, error.config)
    }
    // 无响应内容通常是网络或超时错误，交给 TanStack Query 重试和提示
    return Promise.reject(new BizError(t('http.networkError'), 0, { retryable: true }))
  },
)

/**
 * 凭证过期时刷新并重试，登录不可恢复时清理会话，其他业务错误交给调用方提示
 *
 * @param data 后端返回的业务结果，包含状态码和提示文案
 * @param config 当前请求配置
 * @returns 刷新凭证后重试的响应，或按业务码包装后的失败 Promise
 */
function handleBusinessFailure(
  data: ApiResult,
  config?: AuthRetryRequestConfig,
): Promise<AxiosResponse<ApiResult>> {
  // 1. 核对身份版本，身份已切换时旧请求直接以取消结束
  if (
    config?.authRequestRevision != null
    && config.authRequestRevision !== peekAuthRequestRevision()
  ) {
    return Promise.reject(new CanceledError())
  }

  const { code } = data

  // 2. 凭证过期时刷新并重发原请求；会话终态错误直接清理登录态
  if (REFRESHABLE_CODES.has(code)) {
    return handleTokenExpired(data, config)
  }

  if (AUTH_TERMINAL_CODES.has(code)) {
    return terminateSession(
      createBizError(data),
      config?.authRequestRevision ?? peekAuthRequestRevision(),
    )
  }

  // 3. 权限不足和其余业务错误交给调用方，未捕获时由全局错误处理提示
  return Promise.reject(createBizError(data))
}

/**
 * 处理可刷新的鉴权错误；原请求最多重试一次
 * 刷新被拒时结束当前登录；网络中断、超时或服务器异常时保留登录，原请求按可重试错误失败，下次请求再刷新
 *
 * @param data 后端返回的凭证过期结果
 * @param config 当前请求配置
 * @returns 换新凭证后重新发送原请求得到的响应
 */
async function handleTokenExpired(
  data: ApiResult,
  config?: AuthRetryRequestConfig,
): Promise<AxiosResponse<ApiResult>> {
  // 1. 排除刷新接口和已经重试过的请求，避免重复刷新
  const isRefreshRequest = config?.url?.includes(REFRESH_TOKEN_PATH)

  const revision = config?.authRequestRevision ?? peekAuthRequestRevision()

  if (!config || isRefreshRequest || config.hasRetriedRefreshToken) {
    return terminateSession(createBizError(data), revision)
  }

  config.hasRetriedRefreshToken = true

  // 2. 刷新凭证并核对身份与取消信号，只有本阶段的失败按刷新失败处理
  try {
    ensureCurrentAuthRequestRevision(revision)

    const token = await getRefreshedToken(revision)

    ensureCurrentAuthRequestRevision(revision)
    if (config.signal?.aborted) {
      throw new CanceledError()
    }
    config.headers.Authorization = `Bearer ${token}`
  }
  catch (error) {
    // 身份已切换或请求已取消时以取消结束，原样抛出，不当成刷新失败
    if (isCancel(error)) {
      throw error
    }
    // 网络中断、超时等可重试错误保留登录，原请求失败，下次请求再刷新
    if (isRetryableRequestError(error)) {
      throw error
    }
    return terminateSession(toBizError(error) ?? createBizError(data), revision)
  }

  // 3. 用新凭证重发原请求，重发后的业务或网络错误按普通请求处理
  return instance(config)
}

/**
 * 判断二进制响应是否为文件原件：文件接口会写出 Content-Disposition，业务错误正文不会
 * @param response 二进制请求的成功响应
 */
function hasFileDisposition(response: AxiosResponse): boolean {
  // 跨域未暴露时读不到 Content-Disposition
  const disposition = response.headers['content-disposition']

  return typeof disposition === 'string' && disposition.trim().length > 0
}

/**
 * 二进制请求遇到 JSON 错误时恢复统一业务错误结构
 * @param blob 服务端错误正文
 */
async function parseBinaryError(blob: Blob): Promise<ApiResult> {
  if (blob.size > BINARY_ERROR_MAX_BYTES)
    throw new BizError(t('http.responseInvalid'), 0)
  try {
    const value: unknown = JSON.parse(await blob.text())

    if (isObject(value) && typeof value.code === 'number' && typeof value.message === 'string') {
      return {
        code: value.code,
        message: value.message,
        data: value.data,
        success: value.success === true,
      }
    }
  }
  catch {
    throw new BizError(t('http.responseInvalid'), 0)
  }
  throw new BizError(t('http.responseInvalid'), 0)
}

/**
 * 通过统一请求实例读取文件，沿用登录校验和 JSON 错误处理
 * @param url 文件接口的相对地址
 * @param config 取消信号与请求选项
 * @returns 已确认正文是文件的响应
 */
async function requestBlob(url: string, config?: AxiosRequestConfig): Promise<AxiosResponse<Blob>> {
  const result = await instance.request<Blob>({
    method: 'GET',
    timeout: FILE_TRANSFER_TIMEOUT_MS,
    ...config,
    url,
    responseType: 'blob',
  })

  if (!(result.data instanceof Blob))
    throw new BizError(t('http.responseInvalid'), 0)
  return result
}

/** 带类型的 HTTP 请求方法；拦截器已经确认 `success=true`，因此直接返回业务数据 */
export const http = {
  /**
   * 只返回文件内容，调用方需要文件名时使用 http.file
   * @param url 文件接口的相对地址
   * @param config 取消信号与请求选项
   */
  async blob(url: string, config?: AxiosRequestConfig): Promise<Blob> {
    return (await requestBlob(url, config)).data
  },

  /**
   * 返回文件内容和 Content-Disposition 响应头中的文件名
   * @param url 文件接口的相对地址
   * @param config 取消信号与请求选项
   */
  async file(url: string, config?: AxiosRequestConfig): Promise<FileBlobResult> {
    const result = await requestBlob(url, config)

    return {
      blob: result.data,
      fileName: parseContentDispositionFileName(result.headers['content-disposition']),
    }
  },

  /**
   * 发送 GET 请求并提取通过业务码校验的业务数据
   *
   * @param url 接口相对地址
   * @param params 查询字符串参数
   * @param config Axios 请求配置，可包含取消信号
   * @returns 统一响应体里的 `data` 字段
   */
  async get<T>(url: string, params?: object, config?: HttpRequestConfig) {
    const res = await instance.get<ApiResult<T>>(url, { params, ...config })

    return res.data.data
  },

  /**
   * 发送 POST 请求并提取通过业务码校验的业务数据
   *
   * @param url 接口相对地址
   * @param data 请求正文
   * @param config Axios 请求配置，可包含取消信号或幂等防重键
   * @returns 统一响应体里的 `data` 字段
   */
  async post<T>(url: string, data?: object, config?: HttpRequestConfig) {
    const res = await instance.post<ApiResult<T>>(url, data, config)

    return res.data.data
  },

  /**
   * 发送 PUT 请求并提取通过业务码校验的业务数据
   *
   * @param url 接口相对地址
   * @param data 请求正文
   * @param config Axios 请求配置，可包含取消信号或幂等防重键
   * @returns 统一响应体里的 `data` 字段
   */
  async put<T>(url: string, data?: object, config?: HttpRequestConfig) {
    const res = await instance.put<ApiResult<T>>(url, data, config)

    return res.data.data
  },

  /**
   * 发送 PATCH 请求并提取通过业务码校验的业务数据
   *
   * @param url 接口相对地址
   * @param data 请求正文
   * @param config Axios 请求配置，可包含取消信号或幂等防重键
   * @returns 统一响应体里的 `data` 字段
   */
  async patch<T>(url: string, data?: object, config?: HttpRequestConfig) {
    const res = await instance.patch<ApiResult<T>>(url, data, config)

    return res.data.data
  },

  /**
   * 发送 DELETE 请求并提取通过业务码校验的业务数据
   *
   * @param url 接口相对地址
   * @param config Axios 请求配置，可包含取消信号或幂等防重键
   * @returns 统一响应体里的 `data` 字段
   */
  async delete<T>(url: string, config?: HttpRequestConfig) {
    const res = await instance.delete<ApiResult<T>>(url, config)

    return res.data.data
  },
}
