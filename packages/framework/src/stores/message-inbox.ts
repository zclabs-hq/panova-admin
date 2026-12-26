import type { AnnouncementBoardResult, MessageInboxCountResult } from '@panova/framework/service/api'
import { fetchMessageInboxReadAll, fetchMessageInboxStream, fetchMessageInboxSummary } from '@panova/framework/service/api'
import { peekAuthRequestRevision } from '@panova/framework/service/auth-request-revision'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useRaceGuard } from '@panova/utils/composables/useRaceGuard'
import { useStreamFallback } from '@panova/utils/composables/useStreamFallback'
import { createEventHook } from '@vueuse/core'
import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'

/** 连接断开后第一次重连的等待时间 */
const RETRY_MIN_MS = 3_000

/** 重连等待时间的上限 */
const RETRY_MAX_MS = 60_000

/** 连接断开期间重新查询概况的间隔 */
const POLL_MS = 5 * 60_000

/** 合并服务端连续提示的等待时间，例如公告发布会同时提示公告和站内信 */
const SIGNAL_MERGE_MS = 300

/** 本页操作与服务端为同一变化发来的提示视为一次的时间窗口 */
const ECHO_MS = 3_000

/** 后台任务变化的事件名，数据为任务状态和计数的 JSON */
const TASK_EVENT = 'task'

/** 站内信事件的数据取值：本次变化含待办提醒（业务键以 todo: 开头）时为 todo，否则为 message */
const TODO_SIGNAL = 'todo'

/** 收件箱的页签：站内信 / 公告 */
export type MessageInboxKind = 'message' | 'announcement'

/** 两个页签 */
const ALL_KINDS: MessageInboxKind[] = ['message', 'announcement']

/** 全部已读接口的页签参数 */
const READ_ALL_SCOPE: Record<MessageInboxKind, 'MESSAGE' | 'ANNOUNCEMENT'> = {
  message: 'MESSAGE',
  announcement: 'ANNOUNCEMENT',
}

/**
 * 服务端事件名对应的页签；建立连接时的 inbox 表示两侧都要补查
 *
 * @param name 事件名
 * @returns 有变化的页签，不认识的事件返回空数组
 */
function kindsOfEvent(name: string): MessageInboxKind[] {
  if (name === 'inbox') {
    return ALL_KINDS
  }
  return ALL_KINDS.filter(kind => kind === name)
}

/** 空的未读数 */
function emptyCounts(): MessageInboxCountResult {
  return { message: 0, announcement: 0 }
}

/**
 * 共享未读数、公告及实时提醒，按变化页签刷新概况与列表版本，重复通知合并处理
 * 断线时补查并重连，后台任务事件转交订阅方，身份切换后需重新 start
 */
export const useMessageInboxStore = defineStore('message-inbox', () => {
  /** 各页签的未读数 */
  const counts = shallowRef<MessageInboxCountResult>(emptyCounts())

  /** 当前用户在当前工作区的审批待办数 */
  const todoCount = shallowRef(0)

  /** 当前用户在当前工作区进行中的后台任务数，任务入口据此决定是否读取任务列表 */
  const activeTaskCount = shallowRef(0)

  /** 站内信变化的次数，站内信列表据此重新查询 */
  const messageRevision = ref(0)

  /** 待办提醒变化的次数，审批待办据此重新查询；断线补查时也会推进 */
  const todoRevision = ref(0)

  /** 公告变化的次数，公告列表、横幅和弹窗据此重新查询 */
  const announcementRevision = ref(0)

  /** 需要弹出的公告 */
  const popups = shallowRef<AnnouncementBoardResult[]>([])

  /** 需要显示横幅的公告 */
  const banners = shallowRef<AnnouncementBoardResult[]>([])

  /** 铃铛上的未读总数 */
  const unreadTotal = computed(() => counts.value.message + counts.value.announcement)

  /** 后台任务状态或计数变化的推送，参数为未解析的事件数据 */
  const taskChanged = createEventHook<string>()

  /** 连接已建立且仍在读取，断开、超限或未登录时为 false */
  const connected = shallowRef(false)

  /** 只有服务端明确拒绝超额连接时，才提供手动重连入口 */
  const connectionLimited = shallowRef(false)

  /** 连接断开后重新连上的通知，本次 start 的首次连接不通知 */
  const reconnected = createEventHook<void>()

  /** 已调用 start 且尚未 stop；没有铃铛的身份不建连接，也不查询概况 */
  const { state: started, setTrue: markStarted, setFalse: markStopped } = useBoolean()

  /** 概况请求的先后顺序，连续触发时只采用最后一次 */
  const summaryGuard = useRaceGuard()

  /** 当前连接的取消控制 */
  let controller: Nullable<AbortController> = null

  /** 重连定时器 */
  let retryTimer: ReturnType<typeof setTimeout> | undefined

  /** 下一次重连前的等待时间 */
  let retryDelay = RETRY_MIN_MS

  /** 等待合并的服务端提示 */
  const pendingKinds = new Set<MessageInboxKind>()

  /** 等待合并的提示里含待办提醒 */
  let pendingTodo = false

  /** 合并服务端提示的定时器 */
  let mergeTimer: ReturnType<typeof setTimeout> | undefined

  /** 各页签最近一次本页操作的时间，用来忽略服务端随后发回的同一变化 */
  const localChangedAt: Record<MessageInboxKind, number> = { message: 0, announcement: 0 }

  /** 各页签最近一次服务端提示的时间，提示先到时本页操作不再重复刷新 */
  const signalAt: Record<MessageInboxKind, number> = { message: 0, announcement: 0 }

  /** 本次 start 的首次连接还没收到建立连接的提示，页面初次加载已经查过，不必补查 */
  let skipConnectSignal = false

  /**
   * 重新查询概况：未读数、待办数、任务数、公告弹窗和横幅一个请求取回；失败时保留旧值，等下一次提示或轮询
   *
   * @param identity 请求发起时的登录状态版本号，版本已变化时丢弃结果
   */
  async function refreshSummary(identity = peekAuthRequestRevision()) {
    try {
      await summaryGuard.run(async (isStale) => {
        const latest = await fetchMessageInboxSummary()

        if (!isStale() && identity === peekAuthRequestRevision()) {
          counts.value = { message: latest.message, announcement: latest.announcement }
          todoCount.value = latest.todo
          activeTaskCount.value = latest.activeTasks
          popups.value = latest.popups
          banners.value = latest.banners
        }
      })
    }
    catch {
      // 概况只是提示，查询失败不打扰用户
    }
  }

  /**
   * 写入随待办列表一起取得的待办数，省掉一次概况查询
   *
   * @param total 待办总数
   */
  function applyTodoCount(total: number) {
    todoCount.value = total
  }

  /** 刷新等待中的页签和待办：推进版本号让打开的列表重新查询，概况只查一次 */
  function flush() {
    clearTimeout(mergeTimer)
    mergeTimer = undefined

    // 这次变化含待办提醒，待办数随概况返回
    const todoChanged = pendingTodo

    if (pendingTodo) {
      pendingTodo = false
      todoRevision.value += 1
    }
    if (pendingKinds.size === 0 && !todoChanged) {
      return
    }

    // 只更新发生变化的页签，两个页签共用一次概况查询
    if (pendingKinds.has('message')) {
      messageRevision.value += 1
    }
    if (pendingKinds.has('announcement')) {
      announcementRevision.value += 1
    }

    pendingKinds.clear()
    void refreshSummary()
  }

  /**
   * 断开期间定时补查，或重新连上后补查：两个页签都推进版本号，概况只查一次
   * 不经过 receiveSignal，这次补查不是某个具体变化的提示，不能让随后的本页操作被当成重复而跳过刷新
   */
  function resync() {
    ALL_KINDS.forEach(kind => pendingKinds.add(kind))
    pendingTodo = true
    flush()
  }

  /**
   * 收到服务端提示：本页刚操作过的页签视为同一变化，忽略一次；其余稍等片刻合并后刷新
   *
   * @param kinds 有变化的页签
   * @param todo 变化里含待办提醒；待办由审批操作自己刷新，不参与本页操作的去重
   */
  function receiveSignal(kinds: MessageInboxKind[], todo: boolean) {
    const now = Date.now()

    pendingTodo ||= todo

    for (const kind of kinds) {
      if (now - localChangedAt[kind] < ECHO_MS) {
        localChangedAt[kind] = 0
        continue
      }
      signalAt[kind] = now
      pendingKinds.add(kind)
    }
    if ((pendingKinds.size > 0 || pendingTodo) && mergeTimer === undefined) {
      mergeTimer = setTimeout(flush, SIGNAL_MERGE_MS)
    }
  }

  /**
   * 本页操作改变了收件箱，调用方只在状态确实变化时调用
   * 服务端提示刚到过的页签已经按提交后的数据刷新，不再重复；其余立即刷新，并记下时间以忽略随后发回的提示
   *
   * @param kinds 有变化的页签
   */
  function markChanged(...kinds: MessageInboxKind[]) {
    const now = Date.now()

    for (const kind of kinds) {
      if (now - signalAt[kind] < ECHO_MS) {
        signalAt[kind] = 0
        continue
      }
      localChangedAt[kind] = now
      pendingKinds.add(kind)
    }
    flush()
  }

  /**
   * 全部已读；有标记的条目时通知各处刷新；必读和需回执的公告仍需逐条打开
   *
   * @param kind 只处理一个页签，不传时两个页签都处理
   * @returns 本次标记的条数
   */
  async function readAll(kind?: MessageInboxKind): Promise<number> {
    const count = await fetchMessageInboxReadAll(kind ? READ_ALL_SCOPE[kind] : undefined)

    if (count > 0) {
      markChanged(...(kind
        ? [kind]
        : ALL_KINDS))
    }
    return count
  }

  /**
   * 建立连接并一直读取，结束后按原因决定是否重连
   *
   * @param current 本次连接的取消控制
   */
  async function connect(current: AbortController) {
    let reason: Awaited<ReturnType<typeof fetchMessageInboxStream>> = 'failed'

    // 1. 读取服务端提示，首次连接跳过重复查询，重连成功后补查
    try {
      reason = await fetchMessageInboxStream((name, data) => {
        if (controller !== current || current.signal.aborted)
          return
        if (name === TASK_EVENT) {
          void taskChanged.trigger(data)
          return
        }
        if (name === 'inbox') {
          connected.value = true
          retryDelay = RETRY_MIN_MS
          // 本次 start 的首次连接与页面初次加载重复，不必补查；之后每次重新连上，都通知各方补查断开期间的变化
          if (skipConnectSignal) {
            skipConnectSignal = false
          }
          else {
            void reconnected.trigger()
          }
          return
        }
        receiveSignal(kindsOfEvent(name), data === TODO_SIGNAL)
      }, current.signal)
    }
    catch {
      reason = 'failed'
    }
    // 2. 已取消或被替换的连接不能修改新连接的状态
    if (current.signal.aborted || controller !== current) {
      return
    }
    connected.value = false
    skipConnectSignal = false
    if (reason === 'limited') {
      // 保留定时补查，等用户释放名额后主动重连
      connectionLimited.value = true
      return
    }
    if (reason === 'unauthorized') {
      // 令牌可能已过期：普通请求会触发刷新，之后再连
      await refreshSummary()
    }

    // 3. 逐步延长重连间隔，定时器执行时再次确认仍是当前连接
    retryTimer = setTimeout(() => {
      if (controller === current) {
        void connect(current)
      }
    }, retryDelay)
    retryDelay = Math.min(retryDelay * 2, RETRY_MAX_MS)
  }

  /** 只重试被限额拒绝的连接，保留未读数和补查状态 */
  function retryConnection() {
    if (!controller || !connectionLimited.value)
      return

    connectionLimited.value = false
    void connect(controller)
  }

  /** 按当前登录身份建立连接，已有连接先关闭 */
  function start() {
    stop()
    controller = new AbortController()
    retryDelay = RETRY_MIN_MS
    skipConnectSignal = true
    markStarted()
    void refreshSummary()
    void connect(controller)
  }

  /** 关闭连接并清空未读数，退出登录或切换身份时调用 */
  function stop() {
    // 1. 关闭连接并取消定时任务，防止退出后继续查询或重连
    markStopped()
    controller?.abort()
    controller = null
    clearTimeout(retryTimer)
    clearTimeout(mergeTimer)
    mergeTimer = undefined

    // 2. 清除合并提示和去重时间，下一次登录重新计算
    pendingKinds.clear()
    pendingTodo = false
    localChangedAt.message = 0
    localChangedAt.announcement = 0
    signalAt.message = 0
    signalAt.announcement = 0

    // 3. 清空当前身份的未读数、待办数、任务数、弹窗和横幅，还没返回的概况作废
    summaryGuard.invalidate()
    connected.value = false
    connectionLimited.value = false
    counts.value = emptyCounts()
    todoCount.value = 0
    activeTaskCount.value = 0
    popups.value = []
    banners.value = []
  }

  // 连接可用时只靠推送；断开期间定时补查，重新连上后两个页签都补查一次
  useStreamFallback({
    connected,
    onReconnected: reconnected.on,
    interval: POLL_MS,
    active: started,
    refresh: resync,
  })

  return {
    counts,
    popups,
    banners,
    unreadTotal,
    todoCount,
    activeTaskCount,
    connected,
    connectionLimited,
    retryConnection,
    messageRevision,
    todoRevision,
    announcementRevision,
    start,
    stop,
    markChanged,
    readAll,
    refreshSummary,
    applyTodoCount,
    onTaskChanged: taskChanged.on,
    onReconnected: reconnected.on,
  }
})
