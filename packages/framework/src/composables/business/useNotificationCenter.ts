import type { MESSAGE_CATEGORY } from '@panova/framework/enums'
import type { NotificationTabController, NotificationTabDefinition } from '@panova/framework/plugin'
import type { AnnouncementBoardResult, MessageInboxResult } from '@panova/framework/service/api'
import type { MessageInboxKind } from '@panova/framework/stores/message-inbox'
import { myMessagePath } from '@panova/framework/components/message'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { ROUTE_PATH } from '@panova/framework/constants'
import { getNotificationTabs } from '@panova/framework/plugin'
import { fetchMessageInboxFeed } from '@panova/framework/service/api'
import { useMessageInboxStore } from '@panova/framework/stores/message-inbox'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useQuery } from '@tanstack/vue-query'
import { computed, ref, watch } from 'vue'

/** 收件箱页签键：基础包含消息与公告，插件可追加扩展页签 */
export type InboxTab = string

/** 通知中心的一条通知 */
export interface NotificationEntry {
  id: string
  kind: MessageInboxKind
  title: string
  description: string
  /** 收到时间 */
  createdAt: string
  /** 消息分类，决定图标；公告没有分类 */
  category?: MESSAGE_CATEGORY
  read: boolean
}

/** 通知页签：类别及其标题文案 key */
export interface NotificationTab {
  kind: MessageInboxKind
  labelKey: string
}

/** 插件注册的通知页签与运行态控制器 */
export interface PluginNotificationTabState {
  tab: NotificationTabDefinition
  controller: NotificationTabController
}

/** 通知页签顺序即展示顺序 */
export const NOTIFICATION_TABS: NotificationTab[] = [
  { kind: 'message', labelKey: 'notification.tabMessage' },
  { kind: 'announcement', labelKey: 'notification.tabAnnouncement' },
]

/** 铃铛弹层里插件扩展页签显示的条数 */
const NOTIFICATION_PLUGIN_TAB_LIMIT = 10

/**
 * 站内信转为通知条目
 *
 * @param item 站内信
 * @returns 通知条目
 */
function toEntry(item: MessageInboxResult): NotificationEntry {
  return {
    id: item.id,
    kind: 'message',
    title: item.title ?? '',
    description: item.summary ?? '',
    createdAt: item.createdAt,
    category: item.category,
    read: item.readAt != null,
  }
}

/**
 * 公告转为通知条目
 *
 * @param item 公告
 * @returns 通知条目
 */
function toAnnouncementEntry(item: AnnouncementBoardResult): NotificationEntry {
  return {
    id: item.id,
    kind: 'announcement',
    title: item.title,
    description: item.summary ?? '',
    createdAt: item.publishedAt,
    read: item.readAt != null,
  }
}

/**
 * 顶栏通知中心：未读数由服务端按页签统计，弹层打开时读取最近的消息和公告；同时挂载插件注册的扩展页签
 *
 * @returns 弹层状态、页签、条目和操作
 */
export function useNotificationCenter() {
  /** 未读数与实时提醒 */
  const inboxStore = useMessageInboxStore()

  const { navigateInNamespace } = useNavigation()

  /** 弹层开关 */
  const { state: open, setValue: setOpen } = useBoolean()

  /** 当前选中的通知类别，首次打开默认消息 */
  const activeKind = ref<InboxTab>('message')

  /** 插件注册的扩展页签及其控制器 */
  const pluginTabs: PluginNotificationTabState[] = getNotificationTabs()
    .toSorted((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map(tab => ({
      tab,
      controller: tab.createController({
        mode: 'bell',
        limit: NOTIFICATION_PLUGIN_TAB_LIMIT,
        enabled: () => open.value && activeKind.value === tab.key,
        onSelected: () => setOpen(false),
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

  /** 最近的消息和公告，弹层打开时一次查询，收件箱任一侧变化后重新查询 */
  const query = useQuery({
    queryKey: computed(() => [
      'message-inbox',
      'feed',
      inboxStore.messageRevision,
      inboxStore.announcementRevision,
    ]),
    queryFn: ({ signal }) => fetchMessageInboxFeed({ signal }),
    enabled: open,
    staleTime: 0,
  })

  /** 各类别的条目 */
  const entriesByKind = computed<Record<MessageInboxKind, NotificationEntry[]>>(() => ({
    message: (query.data.value?.messages ?? []).map(toEntry),
    announcement: (query.data.value?.announcements ?? []).map(toAnnouncementEntry),
  }))

  /** 加载中；两类条目一起返回，加载状态相同 */
  const loading = computed(() => query.isFetching.value)

  /** 铃铛角标：未读消息、未读公告与插件扩展页签计数之和 */
  const badgeTotal = computed(() => inboxStore.unreadTotal
    + visiblePluginTabs.value.reduce((sum, entry) => sum + entry.controller.count.value, 0))

  // 弹层打开且停在非该页签时，按需刷新扩展页签计数
  watch(open, (value) => {
    if (!value) {
      return
    }
    for (const entry of visiblePluginTabs.value) {
      if (activeKind.value !== entry.tab.key) {
        void entry.controller.refreshCount?.()
      }
    }
  })

  // 当前激活的扩展页签在切换身份后不可用时，回退到消息页签
  watch(visiblePluginTabs, (entries) => {
    if (activeKind.value !== 'message' && activeKind.value !== 'announcement' && !entries.some(entry => entry.tab.key === activeKind.value)) {
      activeKind.value = 'message'
    }
  })

  /**
   * 打开一条通知：到“我的消息”页面查看详情，详情打开后记为已读
   *
   * @param entry 用户点击的通知
   */
  function handleEntrySelect(entry: NotificationEntry) {
    setOpen(false)
    void navigateInNamespace(myMessagePath(entry.kind, entry.id))
  }

  /** 把当前已收到的消息和公告全部标记已读；必读和需回执的公告仍需逐条打开 */
  async function handleMarkAllRead() {
    await inboxStore.readAll()
  }

  /** 打开“我的消息”页面；激活扩展页签时由扩展页签接管跳转 */
  function handleViewAll() {
    setOpen(false)
    if (activePluginTab.value) {
      activePluginTab.value.controller.viewAll()
      return
    }
    void navigateInNamespace(ROUTE_PATH.MY_MESSAGE)
  }

  return {
    open,
    setOpen,
    tabs: NOTIFICATION_TABS,
    activeKind,
    entriesByKind,
    loading,
    pluginTabs,
    visiblePluginTabs,
    activePluginTab,
    badgeTotal,
    handleEntrySelect,
    handleMarkAllRead,
    handleViewAll,
  }
}
