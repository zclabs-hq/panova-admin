import type { OAuthIdentityType, OAuthPendingAuthorization } from '@panova/framework/service/api'
import { STORAGE_KEY } from '@panova/framework/constants/storage'
import { isOAuthIdentityType } from '@panova/framework/enums'
import { storage } from '@panova/framework/lib/storage'

/** 同源弹窗回调广播频道名称 */
const OAUTH_CALLBACK_CHANNEL = `${STORAGE_KEY.OAUTH_PENDING.name}:callback`

/** 确认回调已由原页面接手的超时毫秒数 */
const OAUTH_CALLBACK_ACK_TIMEOUT_MS = 400

/** 小窗口回传给原页面的扫码回调载荷 */
export interface OAuthCallbackPayload {
  identityType: OAuthIdentityType
  code: Nullable<string>
  state: string
}

interface OAuthCallbackRelayMessage extends OAuthCallbackPayload {
  type: 'oauth-callback'
}

interface OAuthCallbackAckMessage {
  type: 'oauth-callback-ack'
  state: string
}

/**
 * 判断值是否为非空对象记录
 *
 * @param value 待检查的值
 * @returns 为非空对象时返回 true
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

/**
 * 判断广播消息是否为有效的小窗口回调载荷
 *
 * @param data 收到的消息数据
 * @returns 符合回调载荷结构时返回 true
 */
function isOAuthCallbackRelayMessage(data: unknown): data is OAuthCallbackRelayMessage {
  if (!isRecord(data))
    return false
  return data.type === 'oauth-callback'
    && isOAuthIdentityType(data.identityType)
    && typeof data.state === 'string'
    && data.state.length > 0
    && (data.code === null || typeof data.code === 'string')
}

/**
 * 判断广播消息是否为有效的回调确认消息
 *
 * @param data 收到的消息数据
 * @returns 符合确认消息结构时返回 true
 */
function isOAuthCallbackAckMessage(data: unknown): data is OAuthCallbackAckMessage {
  if (!isRecord(data))
    return false
  return data.type === 'oauth-callback-ack'
    && typeof data.state === 'string'
    && data.state.length > 0
}

/**
 * 回调地址中的平台段，等于插件标识，也就是身份类型的小写形式
 *
 * @param identityType 扫码平台
 * @returns 平台段，例如 feishu
 */
export function toOAuthProviderSegment(identityType: OAuthIdentityType): string {
  return identityType.toLowerCase()
}

/**
 * 从回调路由的平台段还原扫码平台
 *
 * @param segment 路由参数中的平台段
 * @returns 扫码平台，不是已知平台时为 null
 */
export function parseOAuthProviderSegment(segment: unknown): Nullable<OAuthIdentityType> {
  const identityType = typeof segment === 'string'
    ? segment.toUpperCase()
    : null

  return isOAuthIdentityType(identityType)
    ? identityType
    : null
}

/**
 * 发起扫码后等待平台回调的授权记录
 * 只保存在当前标签页的 sessionStorage，一次只保留最近发起的一条，回调时读取后立即删除，同一个 state 不会被处理两次
 */
export const pendingOAuthAuthorization = {
  /**
   * 保存新发起的授权，覆盖之前未完成的一条
   *
   * @param pending 授权记录
   */
  save(pending: OAuthPendingAuthorization) {
    storage.session.set(STORAGE_KEY.OAUTH_PENDING, pending)
  },

  /**
   * 离开页面前更新“记住我”勾选；state 不是最近发起的一条时不修改
   *
   * @param state 授权记录的 state
   * @param rememberMe 当前勾选
   */
  updateRememberMe(state: string, rememberMe: boolean) {
    const pending = storage.session.get(STORAGE_KEY.OAUTH_PENDING)

    if (pending?.state === state) {
      storage.session.set(STORAGE_KEY.OAUTH_PENDING, { ...pending, rememberMe })
    }
  },

  /**
   * 查看待处理的授权记录但不删除，平台和 state 都一致时才返回
   *
   * @param identityType 回调的平台
   * @param state 回调带回的 state
   * @returns 授权记录，不一致或不存在时为 null
   */
  peek(identityType: OAuthIdentityType, state: string): Nullable<OAuthPendingAuthorization> {
    const pending = storage.session.get(STORAGE_KEY.OAUTH_PENDING)

    return pending && pending.identityType === identityType && pending.state === state
      ? pending
      : null
  },

  /**
   * 读取并删除授权记录，平台和 state 都一致时才返回
   * 不一致时同样删除，回调来自别的标签页或已经处理过，不能继续使用
   *
   * @param identityType 回调的平台
   * @param state 回调带回的 state
   * @returns 授权记录，不一致或不存在时为 null
   */
  take(identityType: OAuthIdentityType, state: string): Nullable<OAuthPendingAuthorization> {
    const pending = storage.session.get(STORAGE_KEY.OAUTH_PENDING)

    storage.session.remove(STORAGE_KEY.OAUTH_PENDING)
    return pending && pending.identityType === identityType && pending.state === state
      ? pending
      : null
  },
}

/** 通过同源广播将扫码结果发回原页面，超时未收到确认时由回调页继续处理 */
export const oauthCallbackRelay = {
  /**
   * 原页面收到与待绑定会话匹配的回调后回复确认，通知授权窗口可以关闭
   *
   * @param handler 收到回调载荷后的处理器，返回 true 表示已接手处理
   * @returns 取消订阅并关闭频道的函数
   */
  subscribe(handler: (payload: OAuthCallbackPayload) => boolean): () => void {
    if (typeof BroadcastChannel === 'undefined')
      return () => {}

    const channel = new BroadcastChannel(OAUTH_CALLBACK_CHANNEL)

    channel.addEventListener('message', (event: MessageEvent) => {
      if (!isOAuthCallbackRelayMessage(event.data))
        return
      if (!handler({
        identityType: event.data.identityType,
        code: event.data.code,
        state: event.data.state,
      })) {
        return
      }
      /* oxlint-disable unicorn/require-post-message-target-origin -- BroadcastChannel 不接收 targetOrigin */
      channel.postMessage({
        type: 'oauth-callback-ack',
        state: event.data.state,
      } satisfies OAuthCallbackAckMessage)
      /* oxlint-enable unicorn/require-post-message-target-origin */
    })
    return () => {
      channel.close()
    }
  },

  /**
   * 尝试把回调结果转交给发起绑定的原页面，收到确认时返回 true，超时或不支持时返回 false
   *
   * @param payload 本次平台回调带回的平台、授权码和 state
   * @returns 原页面确认接手时为 true
   */
  async deliver(payload: OAuthCallbackPayload): Promise<boolean> {
    if (typeof BroadcastChannel === 'undefined')
      return false

    return new Promise<boolean>((complete) => {
      const channel = new BroadcastChannel(OAUTH_CALLBACK_CHANNEL)

      let settled = false
      let timer: Nullable<ReturnType<typeof setTimeout>> = null

      /**
       * 统一收敛状态、关闭频道与清理计时器
       *
       * @param accepted 是否已被原页面接手
       */
      const finish = (accepted: boolean) => {
        if (settled)
          return
        settled = true
        if (timer !== null)
          clearTimeout(timer)
        channel.close()
        complete(accepted)
      }

      timer = setTimeout(finish, OAUTH_CALLBACK_ACK_TIMEOUT_MS, false)

      channel.addEventListener('message', (event: MessageEvent) => {
        if (isOAuthCallbackAckMessage(event.data) && event.data.state === payload.state)
          finish(true)
      })
      /* oxlint-disable unicorn/require-post-message-target-origin -- BroadcastChannel 不接收 targetOrigin */
      channel.postMessage({
        type: 'oauth-callback',
        ...payload,
      } satisfies OAuthCallbackRelayMessage)
      /* oxlint-enable unicorn/require-post-message-target-origin */
    })
  },
}
