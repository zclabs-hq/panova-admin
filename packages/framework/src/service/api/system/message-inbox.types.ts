import type { MESSAGE_CATEGORY, MESSAGE_PRIORITY, MESSAGE_SOURCE_TYPE } from '@panova/framework/enums'
import type { PageParams } from '@panova/framework/service/types'
import type { AnnouncementBoardResult } from './announcement.types'
import type { MessageAttachmentResult } from './message.types'

// 我的消息的接口类型，字段与后端一一对应

/** 我的消息中的一条站内信；列表不含正文 */
export interface MessageInboxResult {
  /** 投递 ID */
  id: string
  sourceType: MESSAGE_SOURCE_TYPE
  sceneCode?: string
  category?: MESSAGE_CATEGORY
  priority?: MESSAGE_PRIORITY
  title?: string
  /** 纯文本摘要 */
  summary?: string
  /** 正文，只在详情返回 */
  content?: string
  /** 附件，只在详情返回 */
  attachments?: MessageAttachmentResult[]
  /** 跳转的页面路径，不含工作区前缀 */
  actionRoute?: string
  actionParams?: Record<string, unknown>
  readAt?: string
  createdAt: string
}

/** 我的消息的筛选条件，标题按关键字模糊匹配 */
export type MessageInboxSearchParams = Pick<MessageInboxResult, 'title'> & {
  /** 只看未读 */
  unread?: boolean
}

/** 我的消息分页参数 */
export type MessageInboxPageParams = MessageInboxSearchParams & PageParams

/** 各页签的未读数 */
export interface MessageInboxCountResult {
  message: number
  announcement: number
}

/** 我的消息概况：未读数、待办数、进行中的任务数、公告弹窗和顶部横幅，一个接口返回 */
export interface MessageInboxSummaryResult extends MessageInboxCountResult {
  /** 当前工作区的审批待办数 */
  todo: number
  /** 当前工作区等待或进行中的后台任务数，大于 0 时再读取任务列表 */
  activeTasks: number
  /** 需要弹出的公告，不含正文 */
  popups: AnnouncementBoardResult[]
  /** 需要显示横幅的公告，不含正文 */
  banners: AnnouncementBoardResult[]
}

/** 铃铛弹层的最近通知 */
export interface MessageInboxFeedResult {
  /** 最近的站内信，不含正文 */
  messages: MessageInboxResult[]
  /** 最近的公告，置顶在前，不含正文 */
  announcements: AnnouncementBoardResult[]
}
