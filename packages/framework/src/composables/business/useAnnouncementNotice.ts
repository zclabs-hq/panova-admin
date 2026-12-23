import type { AnnouncementBoardResult } from '@panova/framework/service/api'
import type { Ref } from 'vue'
import { isReceiptPending, myMessagePath } from '@panova/framework/components/message'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import {
  fetchAnnouncementBoard,
  fetchAnnouncementBoardReceipt,
} from '@panova/framework/service/api'
import { authRequestRevision } from '@panova/framework/service/auth-request-revision'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { useMessageInboxStore } from '@panova/framework/stores/message-inbox'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useDocumentVisibility, useElementHover, useFocusWithin, useIntervalFn, usePreferredReducedMotion } from '@vueuse/core'
import { computed, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'

/** 本次打开页面期间已关闭或已回执、不再弹出的公告 */
const postponedPopups = ref<Set<string>>(new Set())

/**
 * 加入若干 ID 并替换集合，触发响应式更新
 *
 * @param target 集合
 * @param ids 公告 ID
 */
function addTo(target: typeof postponedPopups, ...ids: string[]) {
  target.value = new Set([
    ...target.value,
    ...ids,
  ])
}

/**
 * 展示未读必读、未回执和设置了弹窗的公告，打开详情时标记已读
 * 关闭后本次页面不再提示，未回执公告下次登录仍会提示
 *
 * @returns 当前弹出的公告和操作
 */
export function useAnnouncementPopup() {
  const { t } = useI18n()

  /** 未读数与收件箱变化 */
  const inboxStore = useMessageInboxStore()

  const { navigateInNamespace } = useNavigation()

  /** 读取详情或提交回执中 */
  const { state: busy, setTrue: startBusy, setFalse: stopBusy } = useBoolean()

  /** 本轮要显示的公告，按首次出现的顺序排列；已读后从概况中消失的公告仍保留，便于来回查看 */
  const queue = ref<string[]>([])

  /** 当前显示第几条 */
  const index = ref(0)

  /** 已读取的详情，切回看过的公告时不再请求 */
  const details = shallowRef<Map<string, AnnouncementBoardResult>>(new Map())

  /** 正在显示的公告详情；切换时读取完成前保留上一条，避免弹窗闪烁 */
  const current = shallowRef<Nullable<AnnouncementBoardResult>>(null)

  /** 当前应显示的公告 ID */
  const activeId = computed(() => queue.value[index.value] ?? null)

  /**
   * 从本轮移除一条公告，并让序号继续指向原来的下一条
   *
   * @param id 公告 ID
   */
  function removeFromQueue(id: string) {
    const position = queue.value.indexOf(id)

    if (position < 0) {
      return
    }
    queue.value = queue.value.filter(item => item !== id)
    if (position < index.value) {
      index.value -= 1
    }
    index.value = Math.min(index.value, Math.max(0, queue.value.length - 1))
  }

  // 概况刷新时，把新出现的待弹公告追加到末尾，已有公告保持原位
  watch(() => inboxStore.popups, (items) => {
    const fresh = items
      .map(item => item.id)
      .filter(id => !postponedPopups.value.has(id) && !queue.value.includes(id))

    if (fresh.length > 0) {
      queue.value = [
        ...queue.value,
        ...fresh,
      ]
    }
  }, { immediate: true })

  // 代入、退出和重新登录后不能沿用另一身份的公告
  watch(authRequestRevision, () => {
    queue.value = []
    index.value = 0
    details.value = new Map()
    current.value = null
  }, { flush: 'sync' })

  /**
   * 读取并缓存一条公告的详情；后端在首次打开时记录已读，未读数随之刷新
   * 读取失败时这条公告本次不再弹出，并从本轮移除
   *
   * @param id 公告 ID
   * @returns 是否读取成功
   */
  async function loadAnnouncement(id: string) {
    // 打开前是否未读；只差回执的公告打开时状态不变
    const wasUnread = inboxStore.popups.find(item => item.id === id)?.readAt == null

    startBusy()
    try {
      const detail = await fetchAnnouncementBoard(id)

      details.value = new Map(details.value).set(id, detail)
      if (wasUnread) {
        inboxStore.markChanged('announcement')
      }
      return true
    }
    catch (error) {
      addTo(postponedPopups, id)
      removeFromQueue(id)
      toastRequestError(error)
      return false
    }
    finally {
      stopBusy()
    }
  }

  // 当前条目变化时同步详情：首次弹出或队列变化时按需读取，手动切换已在 step 中先读好
  watch(activeId, async (id) => {
    if (!id) {
      current.value = null
      return
    }

    const cached = details.value.get(id)

    if (cached) {
      current.value = cached
      return
    }
    if (await loadAnnouncement(id) && activeId.value === id) {
      current.value = details.value.get(id) ?? null
    }
  }, { immediate: true })

  /** 当前公告需要回执且尚未回执 */
  const receiptPending = computed(() => current.value != null && isReceiptPending(current.value))

  /** 本轮是否还有未回执的公告，决定关闭按钮写“稍后处理”还是“关闭” */
  const anyReceiptPending = computed(() => queue.value.some((id) => {
    // 优先用已读取的详情，未切到的用概况中的数据
    const item = details.value.get(id) ?? inboxStore.popups.find(candidate => candidate.id === id)

    return item != null && isReceiptPending(item)
  }))

  /**
   * 切换到前一条或后一条，不循环
   * 没看过的公告先读取详情，读完后序号、标题和正文一起切换，避免序号已变而内容还是上一条
   *
   * @param offset 前一条为 -1，后一条为 1
   */
  async function step(offset: number) {
    const target = index.value + offset

    const id = queue.value[target]

    if (busy.value || id == null) {
      return
    }
    if (!details.value.has(id) && !await loadAnnouncement(id)) {
      return
    }

    // 读取期间队列可能变化，按 ID 重新定位
    const position = queue.value.indexOf(id)

    if (position >= 0) {
      index.value = position
    }
  }

  /** 一次关闭本轮全部公告；本次打开页面期间不再弹出 */
  function close() {
    addTo(postponedPopups, ...queue.value)
    queue.value = []
    index.value = 0
  }

  /** 提交当前公告的回执，再显示本轮剩下的公告；没有剩余时弹窗关闭 */
  async function submitReceipt() {
    const announcement = current.value

    if (!announcement) {
      return
    }
    startBusy()
    try {
      await fetchAnnouncementBoardReceipt(announcement.id)
      toast.success(t('notification.announcement.receiptDone'))
      addTo(postponedPopups, announcement.id)
      removeFromQueue(announcement.id)
      inboxStore.markChanged('announcement')
    }
    finally {
      stopBusy()
    }
  }

  /** 到我的消息查看附件等完整内容，弹窗随之关闭 */
  function viewInMessages() {
    const announcement = current.value

    if (!announcement) {
      return
    }
    close()
    void navigateInNamespace(myMessagePath('announcement', announcement.id))
  }

  return {
    current,
    open: computed(() => queue.value.length > 0 && current.value != null),
    busy,
    index,
    count: computed(() => queue.value.length),
    receiptPending,
    anyReceiptPending,
    step,
    close,
    submitReceipt,
    viewInMessages,
  }
}

/**
 * 顶部横幅：有效公告持续显示，多条自动轮播，也可手动切换；悬停、聚焦、页面隐藏或系统开启减少动态效果时暂停
 *
 * @param root 横幅交互区域，用于悬停和焦点检测
 * @returns 当前横幅和操作
 */
export function useAnnouncementBanner(root: Readonly<Ref<Nullable<HTMLElement>>>) {
  /** 横幅公告随概况一起刷新 */
  const inboxStore = useMessageInboxStore()

  const { navigateInNamespace } = useNavigation()

  /** 服务端返回当前可见且有效的横幅公告 */
  const banners = computed(() => inboxStore.banners)

  /** 鼠标是否停在横幅上 */
  const hovered = useElementHover(root)

  /** 键盘焦点是否在横幅内 */
  const { focused } = useFocusWithin(root)

  /** 后台页面不轮播 */
  const visibility = useDocumentVisibility()

  /** 减少动态效果的偏好 */
  const reducedMotion = usePreferredReducedMotion()

  /** 保留当前公告，概况刷新或排序变化时不突然换条目 */
  const activeId = ref<Nullable<string>>(null)

  /** 最近一次切换的方向，下一条为 1、上一条为 -1，决定滚动动画向上还是向下 */
  const direction = ref<1 | -1>(1)

  // 切换身份时重置当前横幅
  watch(authRequestRevision, () => {
    activeId.value = null
  }, { flush: 'sync' })

  /** 当前公告被移除时回到第一条 */
  const index = computed(() => Math.max(0, banners.value.findIndex(item => item.id === activeId.value)))

  /** 当前展示的公告 */
  const banner = computed(() => banners.value[index.value] ?? null)

  /**
   * 循环切换公告
   * @param offset 前一条为 -1，后一条为 1
   */
  function step(offset: 1 | -1) {
    direction.value = offset
    if (banners.value.length > 0) {
      activeId.value = banners.value[(index.value + offset + banners.value.length) % banners.value.length]?.id ?? null
    }
  }

  /** 每条停留六秒，暂停后恢复会重新计时；组件卸载时自动清理 */
  const rotation = useIntervalFn(() => step(1), 6000, { immediate: false })

  // 当前项首次出现时记住 ID，后续刷新保留该项
  watch(banner, (item) => {
    activeId.value = item?.id ?? null
  }, { immediate: true })

  watch([
    () => banners.value.length,
    hovered,
    focused,
    reducedMotion,
    visibility,
  ], ([count, isHovered, isFocused, motion, pageVisibility]) => {
    if (count > 1 && !isHovered && !isFocused && motion !== 'reduce' && pageVisibility === 'visible') {
      rotation.resume()
    }
    else {
      rotation.pause()
    }
  }, { immediate: true })

  /**
   * 查看横幅公告
   *
   * @param item 公告
   */
  function view(item: AnnouncementBoardResult) {
    void navigateInNamespace(myMessagePath('announcement', item.id))
  }

  return {
    banner,
    index,
    count: computed(() => banners.value.length),
    direction,
    step,
    view,
  }
}
