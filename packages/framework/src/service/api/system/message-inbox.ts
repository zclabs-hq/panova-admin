import type { FetchRequestContext, PageResult } from '@panova/framework/service/types'
import type {
  MessageInboxFeedResult,
  MessageInboxPageParams,
  MessageInboxResult,
  MessageInboxSummaryResult,
} from './message-inbox.types'
import { appEnv } from '@panova/framework/config/env'
import { STORAGE_KEY } from '@panova/framework/constants'
import { RESULT_CODE } from '@panova/framework/enums'
import { authSessionStorage } from '@panova/framework/lib/auth-session-storage'
import i18n from '@panova/framework/locales'
import { http } from '@panova/framework/service/request'

// 我的消息：个人入口，需要个人中心下的“我的消息”权限；用户和工作区由后端从登录信息中取得

/**
 * 分页查询我的站内信
 *
 * @param data 分页和筛选条件
 * @param context 请求上下文，可用取消信号（signal）终止过期请求
 * @returns 站内信分页结果，不含正文
 */
export function fetchMessageInboxPage(data: MessageInboxPageParams, context?: FetchRequestContext) {
  return http.post<PageResult<MessageInboxResult>>('/sys/message-inbox/page', data, { signal: context?.signal })
}

/**
 * 查询我的消息概况：铃铛未读数、公告弹窗和顶部横幅
 *
 * @param context 请求上下文，可用取消信号（signal）终止过期请求
 * @returns 未读数和需要提醒的公告
 */
export function fetchMessageInboxSummary(context?: FetchRequestContext) {
  return http.get<MessageInboxSummaryResult>('/sys/message-inbox/summary', undefined, { signal: context?.signal })
}

/**
 * 打开一条站内信，第一次打开时后端记录已读
 *
 * @param id 投递 ID
 * @returns 站内信，含正文
 */
export function fetchMessageInbox(id: string) {
  return http.get<MessageInboxResult>(`/sys/message-inbox/${id}`)
}

/**
 * 下载本人收到的站内信附件
 * @param id 投递 ID
 * @param fileId 消息附件 ID
 * @returns 文件原件
 */
export function fetchMessageInboxAttachment(id: string, fileId: string) {
  return http.blob(`/sys/message-inbox/${id}/attachment/${fileId}`, {
    params: { download: true },
    timeout: 0,
  })
}

/**
 * 铃铛弹层的最近通知：最近的站内信和公告各 10 条
 *
 * @param context 请求上下文，可用取消信号（signal）终止过期请求
 * @returns 最近通知，不含正文
 */
export function fetchMessageInboxFeed(context?: FetchRequestContext) {
  return http.get<MessageInboxFeedResult>('/sys/message-inbox/feed', undefined, { signal: context?.signal })
}

/**
 * 把当前已收到的未读消息全部标记已读；必读和需回执的公告须逐条打开
 *
 * @param kind 只处理一个页签，不传时站内信和公告都处理
 * @returns 本次标记的条数
 */
export function fetchMessageInboxReadAll(kind?: 'MESSAGE' | 'ANNOUNCEMENT') {
  return http.post<number>('/sys/message-inbox/read-all', undefined, {
    params: kind
      ? { kind }
      : undefined,
  })
}

/**
 * 标记一条站内信已读或未读
 *
 * @param id 投递 ID
 * @param read true 标为已读，false 改回未读
 */
export function fetchMessageInboxRead(id: string, read = true) {
  return http.post<null>(`/sys/message-inbox/${id}/read`, undefined, {
    params: { read },
  })
}

/** 站内提醒连接的结果 */
export type MessageInboxStreamEnd = 'closed' | 'unauthorized' | 'limited' | 'failed'

/** 服务端每 25 秒发一次心跳；超过这个时间什么都没收到，就当连接已经失效 */
const STREAM_IDLE_MS = 60_000

/**
 * 打开站内提醒连接，直到服务端关闭、网络中断、长时间收不到数据或调用方取消
 * 休眠唤醒、切换网络后，底层连接可能已经断了而浏览器还没察觉；收不到心跳时主动中断，按普通失败交给调用方重连
 *
 * @param onEvent 收到事件后的处理，参数为事件名和数据；收件箱提示的数据与事件名相同，任务提示的数据是任务 ID
 * @param signal 取消信号
 * @returns 连接结束的原因
 */
export async function fetchMessageInboxStream(onEvent: (name: string, data: string) => void, signal: AbortSignal): Promise<MessageInboxStreamEnd> {
  const connection = new AbortController()

  /** 中断本次连接 */
  const abortConnection = () => connection.abort()

  // 收不到数据时中断连接的定时器
  let idleTimer = setTimeout(abortConnection, STREAM_IDLE_MS)

  signal.addEventListener('abort', abortConnection, { once: true })
  try {
    return await readMessageInboxStream(onEvent, connection.signal, () => {
      clearTimeout(idleTimer)
      idleTimer = setTimeout(abortConnection, STREAM_IDLE_MS)
    })
  }
  finally {
    clearTimeout(idleTimer)
    signal.removeEventListener('abort', abortConnection)
  }
}

/**
 * 建立事件流连接并逐段读取
 * 浏览器的 EventSource 不能带请求头，这里用 fetch 读取事件流，令牌放在请求头而不是地址里
 *
 * @param onEvent 收到事件后的处理，参数为事件名和数据
 * @param signal 本次连接的中断信号
 * @param markAlive 每收到一段数据调用一次，心跳注释行也算
 * @returns 连接结束的原因
 */
async function readMessageInboxStream(
  onEvent: (name: string, data: string) => void,
  signal: AbortSignal,
  markAlive: () => void,
): Promise<MessageInboxStreamEnd> {
  // 1. 读取当前令牌，通过请求头建立事件流连接
  const token = authSessionStorage.get(STORAGE_KEY.TOKEN)

  if (!token) {
    return 'unauthorized'
  }

  const response = await fetch(`${appEnv.VITE_APP_BASE_API}/sys/message-inbox/stream`, {
    headers: {
      'Accept': 'text/event-stream, application/json',
      'Authorization': `Bearer ${token}`,
      'Accept-Language': i18n.global.locale.value,
    },
    signal,
  })

  markAlive()

  // 2. 区分未登录、连接超限和普通失败，交给调用方决定是否重连
  if (response.status === 401) {
    return 'unauthorized'
  }
  if (response.status === 429) {
    // 只识别服务端明确返回的连接超限，其他限流仍按普通失败重试
    const result: unknown = await response.json()

    if (result !== null && typeof result === 'object' && 'code' in result && result.code === RESULT_CODE.SSE_CONNECTION_LIMIT) {
      return 'limited'
    }
  }
  if (!response.ok || !response.body || !(response.headers.get('content-type') ?? '').includes('text/event-stream')) {
    return 'failed'
  }

  // 3. 按行读取事件流，未读完整的行留到下一片段，遇到空行才通知调用方
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()

  // 尚未凑成完整一行的内容
  let buffer = ''

  // 当前事件的名称，空行时派发
  let eventName = ''

  // 当前事件的数据，多行时按换行拼接
  let dataLines: string[] = []

  for (;;) {
    // oxlint-disable-next-line no-await-in-loop -- 流只能按顺序逐段读取
    const { value, done } = await reader.read()

    if (done) {
      return 'closed'
    }
    markAlive()
    buffer += value

    const lines = buffer.split(/\r?\n/)

    buffer = lines.pop() ?? ''
    for (const line of lines) {
      if (line.startsWith('event:')) {
        eventName = line.slice('event:'.length).trim()
      }
      else if (line.startsWith('data:')) {
        // 按事件流格式，冒号后的一个空格不属于数据
        dataLines.push(line.slice('data:'.length).replace(/^ /, ''))
      }
      else if (line === '' && eventName !== '') {
        onEvent(eventName, dataLines.join('\n'))
        eventName = ''
        dataLines = []
      }
    }
  }
}
