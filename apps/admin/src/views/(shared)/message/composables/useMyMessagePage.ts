import type { InboxTab, PluginNotificationTabState } from '@panova/framework/composables/business'
import type { LocationQueryRaw } from '@panova/framework/router'
import type { MessageAttachmentResult, MessageInboxResult } from '@panova/framework/service/api'
import { MY_MESSAGE_QUERY_KEY } from '@panova/framework/components/message'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { SERVER_PAGE_SIZES } from '@panova/framework/constants'
import { getNotificationTabs } from '@panova/framework/plugin'
import {
  fetchMessageInbox,
  fetchMessageInboxAttachment,
  fetchMessageInboxPage,
  fetchMessageInboxRead,
} from '@panova/framework/service/api'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { useMessageInboxStore } from '@panova/framework/stores/message-inbox'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { downloadInboxAttachment, useInboxList } from './useInboxList'
import { useMyAnnouncementBoard } from './useMyAnnouncementBoard'

/** 我的消息扩展页签显示的条数，更多的在各自中心页面查看 */
const MY_PLUGIN_TAB_LIMIT = 20

/**
 * 跳转参数转为页面参数，只保留文字、数字和布尔值
 *
 * @param params 消息携带的跳转参数
 * @returns 页面参数
 */
function toActionQuery(params?: Nullable<Record<string, unknown>>): LocationQueryRaw {
  const query: LocationQueryRaw = {}

  for (const [key, value] of Object.entries(params ?? {})) {
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      query[key] = String(value)
    }
  }
  return query
}

/**
 * 我的消息列表与详情，按 messageRevision 刷新，地址含 id 时直接打开对应消息
 *
 * @returns 页面状态和操作
 */
export function useMyMessagePage() {
  const { t } = useI18n()

  /** 未读数与收件箱变化 */
  const inboxStore = useMessageInboxStore()

  const { route, navigateToMenuRoute, replaceTo } = useNavigation()

  /** 铃铛或邮件中的链接，公告优先 */
  const link = computed<Nullable<{ kind: InboxTab, id: string }>>(() => {
    const announcement = route.query[MY_MESSAGE_QUERY_KEY.announcement]

    if (typeof announcement === 'string' && announcement)
      return { kind: 'announcement', id: announcement }

    const message = route.query[MY_MESSAGE_QUERY_KEY.message]

    return typeof message === 'string' && message
      ? { kind: 'message', id: message }
      : null
  })

  /** 只让链接对应的列表等待读取详情、同步已读状态 */
  const pendingLink = shallowRef(link.value)

  /** 当前页签 */
  const activeKind = ref<InboxTab>(link.value?.kind ?? 'message')

  /** 公告页签 */
  const board = useMyAnnouncementBoard(() => activeKind.value === 'announcement' && pendingLink.value?.kind !== 'announcement')

  /** 插件注册的扩展页签及其控制器 */
  const pluginTabs: PluginNotificationTabState[] = getNotificationTabs()
    .toSorted((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map(tab => ({
      tab,
      controller: tab.createController({
        mode: 'page',
        limit: MY_PLUGIN_TAB_LIMIT,
        enabled: () => activeKind.value === tab.key,
        onUnavailable: () => {
          if (activeKind.value === tab.key) {
            activeKind.value = 'message'
          }
        },
      }),
    }))

  /** 当前身份可见的插件扩展页签 */
  const visiblePluginTabs = computed(() => pluginTabs.filter(entry => entry.controller.available.value))

  /** 当前激活的插件扩展页签 */
  const activePluginTab = computed(() => visiblePluginTabs.value.find(entry => entry.tab.key === activeKind.value))

  // 当前激活的扩展页签在切换身份后不可用时，回退到消息页签
  watch(visiblePluginTabs, (entries) => {
    if (activeKind.value !== 'message' && activeKind.value !== 'announcement' && !entries.some(entry => entry.tab.key === activeKind.value)) {
      activeKind.value = 'message'
    }
  })

  /** 站内信列表 */
  const list = useInboxList<MessageInboxResult>({
    queryKey: () => [
      'message-inbox',
      'page',
      inboxStore.messageRevision,
    ],
    fetch: fetchMessageInboxPage,
    enabled: () => activeKind.value === 'message' && pendingLink.value?.kind !== 'message',
  })

  /** 正在读取或切换当前消息 */
  const { state: busy, setTrue: startBusy, setFalse: stopBusy } = useBoolean()

  /** 右侧显示的消息，含正文 */
  const current = shallowRef<Nullable<MessageInboxResult>>(null)

  /** 正在打开的消息 ID；连续点击时只采用最后一次的结果 */
  const pendingId = ref<Nullable<string>>(null)

  /** 列表高亮的消息：读取中先高亮目标，读完后即当前消息 */
  const selectedId = computed(() => pendingId.value ?? current.value?.id ?? null)

  /**
   * 打开一条消息；第一次打开时后端记为已读，这里同步刷新未读数和列表，已读的消息只读取详情
   * 切到另一条时先清掉旧详情显示加载中，避免读取期间仍显示上一条
   *
   * @param id 投递 ID
   */
  async function open(id: string) {
    const wasUnread = list.isUnread(id)

    pendingId.value = id
    if (current.value?.id !== id) {
      current.value = null
    }
    startBusy()
    try {
      const detail = await fetchMessageInbox(id)

      // 读取期间又点了别的消息时丢弃这次结果，未读数照常刷新
      if (pendingId.value === id) {
        current.value = detail
      }
      if (wasUnread) {
        inboxStore.markChanged('message')
      }
    }
    catch (error) {
      if (pendingId.value === id) {
        toastRequestError(error)
      }
    }
    finally {
      if (pendingId.value === id) {
        pendingId.value = null
        stopBusy()
      }
    }
  }

  /**
   * 下载当前消息中仍可访问的附件
   * @param attachment 附件
   */
  function download(attachment: MessageAttachmentResult) {
    return downloadInboxAttachment(current.value?.id, attachment, fetchMessageInboxAttachment)
  }

  /** 切换当前消息的已读、未读状态 */
  async function toggleRead() {
    const message = current.value

    if (!message) {
      return
    }

    const markRead = !message.readAt

    startBusy()
    try {
      await fetchMessageInboxRead(message.id, markRead)
      // 提交期间切到了别的消息时不改右侧详情，只刷新列表和未读数
      if (current.value?.id === message.id) {
        current.value = {
          ...current.value,
          readAt: markRead
            ? new Date().toISOString()
            : undefined,
        }
      }
      inboxStore.markChanged('message')
    }
    finally {
      // 正在打开另一条消息时，加载状态由那次读取复位
      if (pendingId.value === null) {
        stopBusy()
      }
    }
  }

  // 打开后去掉参数，刷新页面不会重复打开
  watch(link, async (target) => {
    if (!target)
      return

    pendingLink.value = target
    activeKind.value = target.kind

    const detail = target.kind === 'announcement'
      ? board.open(target.id)
      : open(target.id)

    void replaceTo({ path: route.path })
    await detail
    if (pendingLink.value === target)
      pendingLink.value = null
  }, { immediate: true })

  /** 全部已读；右侧正在看的消息同步显示为已读 */
  async function readAll() {
    const count = await inboxStore.readAll('message')

    if (current.value && !current.value.readAt) {
      current.value = {
        ...current.value,
        readAt: new Date().toISOString(),
      }
    }
    toast.success(t('page.message.readAllDone', { count }))
  }

  /**
   * 打开消息关联的业务页面；跳转动作保存的是菜单路由名，当前后台没有该页面时提示
   *
   * @param message 当前消息
   */
  function handleAction(message: MessageInboxResult) {
    if (message.actionRoute && !navigateToMenuRoute(message.actionRoute, toActionQuery(message.actionParams))) {
      toast.warning(t('page.message.actionUnavailable'))
    }
  }

  /**
   * 切换页签
   *
   * @param kind 页签
   */
  function setActiveKind(kind: InboxTab) {
    activeKind.value = kind
  }

  return {
    activeKind,
    setActiveKind,
    board,
    visiblePluginTabs,
    activePluginTab,
    ...list,
    pageSizes: SERVER_PAGE_SIZES,
    counts: computed(() => inboxStore.counts),
    busy,
    current,
    selectedId,
    open,
    download,
    toggleRead,
    readAll,
    handleAction,
  }
}

export type UseMyMessagePageReturn = ReturnType<typeof useMyMessagePage>
