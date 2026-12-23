import type { StorageKey, StorageKeyName, StorageValue } from '@panova/framework/constants/storage'
import { STORAGE_KEY, SYNCED_AUTH_SESSION_KEYS } from '@panova/framework/constants/storage'
import { storage } from '@panova/framework/lib/storage'
import { generateUuid } from '@panova/utils/crypto'

/**
 * 认证会话仍然保存在 sessionStorage
 * 本模块只增加同源标签页同步，不定义另一套 key 或值类型
 */

interface AuthSessionMessage {
  type: 'auth-session'
  /** STORAGE_KEY 中的认证会话 key 名称 */
  key: string
  /** JSON 文本；null 表示删除该会话值 */
  serialized: string | null
  /** 新标签页握手时只允许指定实例接收 */
  recipientId?: string
}

interface IdentityReplacementMessage {
  type: 'identity-replacement'
  /** 全部认证会话键的 JSON 文本；null 表示删除 */
  values: Record<string, string | null>
}

interface AuthSessionRequestMessage {
  type: 'auth-session-request'
  requesterId: string
}

type AuthChannelMessage =
  | AuthSessionMessage
  | AuthSessionRequestMessage
  | IdentityReplacementMessage
type AuthSessionListener = (message: AuthSessionMessage) => void
type IdentityReplacementListener = () => void

/** 参与跨标签页同步的认证存储键名称 */
const syncedSessionNames: Set<string> = new Set(SYNCED_AUTH_SESSION_KEYS.map(key => key.name))

/** 认证存储发生变化时的订阅集合 */
const listeners = new Set<AuthSessionListener>()

/** 身份替换前冻结旧状态的订阅集合 */
const identityFreezeListeners = new Set<IdentityReplacementListener>()

/** 身份替换完成后应用新状态的订阅集合 */
const identityAppliedListeners = new Set<IdentityReplacementListener>()

/** 按部署存储前缀隔离的认证广播频道名称 */
const channelName = `${STORAGE_KEY.TOKEN.name}:sync`

/** 浏览器支持时创建的跨标签页广播通道 */
const channel = typeof BroadcastChannel === 'undefined'
  ? null
  : new BroadcastChannel(channelName)

/** 当前页面实例标识，忽略自己发出的广播 */
const channelInstanceId = generateUuid()

let broadcastSuspended = false
let applyingIdentityReplacement = false

/**
 * 浏览器禁用 sessionStorage 时按会话值缺失处理
 * @param key 需要读取原始序列化值的认证存储键
 */
function readSerialized<TKey extends StorageKeyName>(key: StorageKey<TKey>): string | null {
  try {
    return sessionStorage.getItem(key.name)
  }
  catch {
    return null
  }
}

/**
 * 先写当前标签页，成功后再广播，避免传播尚未写入存储的状态
 * @param message 收到或本地生成的认证状态变更消息
 * @param broadcast 是否继续向其他标签页广播，接收远端消息时为 false
 */
function writeSerialized(message: AuthSessionMessage, broadcast: boolean) {
  try {
    if (message.serialized === null) {
      sessionStorage.removeItem(message.key)
    }
    else {
      sessionStorage.setItem(message.key, message.serialized)
    }
  }
  catch {
    return
  }
  if (broadcast && !broadcastSuspended) {
    // oxlint-disable-next-line unicorn/require-post-message-target-origin -- BroadcastChannel 不接收 targetOrigin
    channel?.postMessage(message)
  }
}

/** 读取当前标签页全部认证会话键，供身份快照广播 */
function readAllSerialized(): Record<string, string | null> {
  const values: Record<string, string | null> = {}

  SYNCED_AUTH_SESSION_KEYS.forEach((key) => {
    values[key.name] = readSerialized(key)
  })
  return values
}

/**
 * 将成对凭证写入当前标签页，不再逐键广播；订阅通知由调用方统一发出
 * @param values 按存储键名组织的序列化认证快照
 */
function applySerializedSnapshot(values: Record<string, string | null>) {
  SYNCED_AUTH_SESSION_KEYS.forEach((key) => {
    writeSerialized({
      type: 'auth-session',
      key: key.name,
      serialized: values[key.name] ?? null,
    }, false)
  })
}

channel?.addEventListener('message', (event: MessageEvent<AuthChannelMessage>) => {
  const message = event.data

  if (!message) {
    return
  }

  // 1. 新打开标签页请求认证会话时，回传当前标签页持有的非空会话键
  if (message.type === 'auth-session-request') {
    SYNCED_AUTH_SESSION_KEYS.forEach((key) => {
      const serialized = readSerialized(key)

      if (serialized !== null) {
        /* oxlint-disable unicorn/require-post-message-target-origin -- BroadcastChannel 不接收 targetOrigin */
        channel?.postMessage({
          type: 'auth-session',
          key: key.name,
          serialized,
          recipientId: message.requesterId,
        } satisfies AuthSessionMessage)
        /* oxlint-enable unicorn/require-post-message-target-origin */
      }
    })
    return
  }

  // 2. 收到成套身份替换消息时，先通知旧界面冻结，再原子写入凭证并触发重载
  if (message.type === 'identity-replacement') {
    applyingIdentityReplacement = true
    try {
      // 先让旧界面盖上遮罩，再将成对凭证写入存储，避免身份切换期间用新令牌提交旧身份的数据
      identityFreezeListeners.forEach(listener => listener())
      applySerializedSnapshot(message.values)
      SYNCED_AUTH_SESSION_KEYS.forEach((key) => {
        const next: AuthSessionMessage = {
          type: 'auth-session',
          key: key.name,
          serialized: message.values[key.name] ?? null,
        }

        listeners.forEach(listener => listener(next))
      })
    }
    finally {
      applyingIdentityReplacement = false
    }
    identityAppliedListeners.forEach(listener => listener())
    return
  }

  // 3. 普通单键更新：仅接收已登记的认证存储键并在写入本地后通知订阅方
  if (!syncedSessionNames.has(message.key)) {
    return
  }
  if (message.recipientId && message.recipientId !== channelInstanceId) {
    return
  }
  writeSerialized(message, false)
  listeners.forEach(listener => listener(message))
})

/** sessionStorage 认证会话入口；调用方不直接处理序列化和跨标签同步 */
export const authSessionStorage = {
  /**
   * 读取当前标签页会话值；缺失或 JSON 损坏时返回 key 的默认值
   * @param key 需要读取的类型化认证存储键
   */
  get<TKey extends StorageKeyName>(key: StorageKey<TKey>): StorageValue<TKey> {
    return storage.session.get(key)
  },

  /**
   * 写入当前标签页，并把同一会话值同步给其他标签页
   * @param key 需要更新的类型化认证存储键
   * @param value 该键对应的新认证值
   */
  set<TKey extends StorageKeyName>(key: StorageKey<TKey>, value: StorageValue<TKey>) {
    writeSerialized({
      type: 'auth-session',
      key: key.name,
      serialized: JSON.stringify(value),
    }, true)
  },

  /** 正在应用身份快照时，逐键监听不要再按普通续期处理 */
  isApplyingIdentityReplacement(): boolean {
    return applyingIdentityReplacement
  },

  /**
   * 静默写入当前标签页的凭证，避免登录过程先逐键广播 TOKEN 再广播 REFRESH_TOKEN
   * @param writer 在同一身份替换阶段执行的存储更新回调
   */
  runSilent(writer: () => void) {
    broadcastSuspended = true
    try {
      writer()
    }
    finally {
      broadcastSuspended = false
    }
  },

  /** 把当前标签页已写入存储的成对凭证发给其他标签页，作为一次身份替换 */
  notifyIdentityReplaced() {
    /* oxlint-disable unicorn/require-post-message-target-origin -- BroadcastChannel 不接收 targetOrigin */
    channel?.postMessage({
      type: 'identity-replacement',
      values: readAllSerialized(),
    } satisfies IdentityReplacementMessage)
    /* oxlint-enable unicorn/require-post-message-target-origin */
  },

  /**
   * 其他标签页的身份快照到达后、写入新凭证前通知，用来遮住旧界面
   * @param listener 冻结当前界面写入的回调
   */
  subscribeIdentityFreeze(listener: IdentityReplacementListener) {
    identityFreezeListeners.add(listener)
    return () => identityFreezeListeners.delete(listener)
  },

  /**
   * 成对凭证已经写入当前标签页后通知，用来重建上下文
   * @param listener 凭证写入存储后的回调
   */
  subscribeIdentityApplied(listener: IdentityReplacementListener) {
    identityAppliedListeners.add(listener)
    return () => identityAppliedListeners.delete(listener)
  },

  /**
   * 从当前标签页删除会话值，并同步删除其他标签页中的副本
   * @param keys 需要同时删除的认证存储键
   */
  remove<TKey extends StorageKeyName>(...keys: StorageKey<TKey>[]) {
    keys.forEach(key => writeSerialized({ type: 'auth-session', key: key.name, serialized: null }, true))
  },

  /**
   * 订阅其他标签页对单个认证键的增删改
   * @param listener 收到单键同步消息后的回调
   */
  subscribe(listener: AuthSessionListener) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
}

// 新标签页没有 sessionStorage 副本，主动向已登录标签页请求当前认证会话
/* oxlint-disable unicorn/require-post-message-target-origin -- BroadcastChannel 不接收 targetOrigin */
channel?.postMessage({
  type: 'auth-session-request',
  requesterId: channelInstanceId,
} satisfies AuthSessionRequestMessage)
/* oxlint-enable unicorn/require-post-message-target-origin */
