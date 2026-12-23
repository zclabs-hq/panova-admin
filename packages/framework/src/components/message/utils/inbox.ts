import type { AnnouncementBoardResult } from '@panova/framework/service/api'
import type { MessageInboxKind } from '@panova/framework/stores/message-inbox'
import { ROUTE_PATH } from '@panova/framework/constants'
import { ANNOUNCEMENT_READ_REQUIREMENT } from '@panova/framework/enums'

// 我的消息相关的纯函数：铃铛、公告弹窗、横幅和我的消息页面共用

/** 我的消息页面打开指定条目的地址参数：公告用 announcementId，站内信用 id */
export const MY_MESSAGE_QUERY_KEY: Record<MessageInboxKind, string> = {
  message: 'id',
  announcement: 'announcementId',
}

/**
 * 公告是否还需要本人回执
 *
 * @param announcement 公告
 * @returns 需要回执且尚未回执时为 true
 */
export function isReceiptPending(announcement: Pick<AnnouncementBoardResult, 'readRequirement' | 'receiptAt'>): boolean {
  return announcement.readRequirement === ANNOUNCEMENT_READ_REQUIREMENT.RECEIPT && announcement.receiptAt == null
}

/**
 * 我的消息页面中打开一条消息或公告的地址，不带后台前缀
 *
 * @param kind 页签
 * @param id 消息或公告 ID
 * @returns 页面地址
 */
export function myMessagePath(kind: MessageInboxKind, id: string): string {
  return `${ROUTE_PATH.MY_MESSAGE}?${MY_MESSAGE_QUERY_KEY[kind]}=${encodeURIComponent(id)}`
}
