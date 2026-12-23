import type { AnnouncementBoardResult, MessageAttachmentResult } from '@panova/framework/service/api'
import {
  fetchAnnouncementBoard,
  fetchAnnouncementBoardAttachment,
  fetchAnnouncementBoardPage,
  fetchAnnouncementBoardReceipt,
} from '@panova/framework/service/api'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { useMessageInboxStore } from '@panova/framework/stores/message-inbox'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { downloadInboxAttachment, useInboxList } from './useInboxList'

/**
 * 我的公告：分页列表、打开详情（第一次打开记为已读）、提交回执、全部已读和下载附件
 * 公告栏随收件箱变化重新查询；必读和需回执的公告不受全部已读影响
 *
 * @param enabled 公告页签是否在显示
 * @returns 公告列表、当前公告和操作
 */
export function useMyAnnouncementBoard(enabled: () => boolean) {
  const { t } = useI18n()

  /** 未读数与收件箱变化 */
  const inboxStore = useMessageInboxStore()

  /** 公告列表 */
  const list = useInboxList<AnnouncementBoardResult>({
    queryKey: () => [
      'announcement-board',
      'page',
      inboxStore.announcementRevision,
    ],
    fetch: fetchAnnouncementBoardPage,
    enabled,
  })

  /** 正在读取或提交 */
  const { state: busy, setTrue: startBusy, setFalse: stopBusy } = useBoolean()

  /** 右侧显示的公告，含正文和附件 */
  const current = shallowRef<Nullable<AnnouncementBoardResult>>(null)

  /** 正在打开的公告 ID；连续点击时只采用最后一次的结果 */
  const pendingId = ref<Nullable<string>>(null)

  /** 列表高亮的公告：读取中先高亮目标，读完后即当前公告 */
  const selectedId = computed(() => pendingId.value ?? current.value?.id ?? null)

  /**
   * 打开一条公告；第一次打开时后端记为已读，这里刷新未读数和列表
   * 切到另一条时先清掉旧详情显示加载中，避免读取期间仍显示上一条
   *
   * @param id 公告 ID
   */
  async function open(id: string) {
    pendingId.value = id
    if (current.value?.id !== id) {
      current.value = null
    }
    startBusy()
    try {
      const detail = await fetchAnnouncementBoard(id)

      const wasUnread = list.isUnread(id)

      // 读取期间又点了别的公告时丢弃这次结果，未读数照常刷新
      if (pendingId.value === id) {
        current.value = detail
      }
      if (wasUnread) {
        inboxStore.markChanged('announcement')
      }
    }
    catch (error) {
      if (pendingId.value === id) {
        current.value = null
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

  /** 提交回执：确认已阅读并知悉 */
  async function submitReceipt() {
    const announcement = current.value

    if (!announcement) {
      return
    }
    startBusy()
    try {
      await fetchAnnouncementBoardReceipt(announcement.id)

      const now = new Date().toISOString()

      // 提交期间切到了别的公告时不改右侧详情，只刷新列表和未读数
      if (current.value?.id === announcement.id) {
        current.value = { ...current.value, receiptAt: now, readAt: current.value.readAt ?? now }
      }
      toast.success(t('notification.announcement.receiptDone'))
      inboxStore.markChanged('announcement')
    }
    finally {
      // 正在打开另一条公告时，加载状态由那次读取复位
      if (pendingId.value === null) {
        stopBusy()
      }
    }
  }

  /** 全部已读，必读和需回执的公告仍需逐条打开 */
  async function readAll() {
    const count = await inboxStore.readAll('announcement')

    toast.success(t('page.message.announcement.readAllDone', { count }))
  }

  /**
   * 下载当前公告的附件
   *
   * @param attachment 附件
   */
  function download(attachment: MessageAttachmentResult) {
    return downloadInboxAttachment(current.value?.id, attachment, fetchAnnouncementBoardAttachment)
  }

  return {
    ...list,
    busy,
    current,
    selectedId,
    open,
    submitReceipt,
    readAll,
    download,
  }
}

export type UseMyAnnouncementBoardReturn = ReturnType<typeof useMyAnnouncementBoard>
