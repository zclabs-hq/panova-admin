import type { ANNOUNCEMENT_DISPLAY_MODE, ANNOUNCEMENT_READ_REQUIREMENT, ANNOUNCEMENT_STATUS, ANNOUNCEMENT_TARGET_MEMBER_TYPE, ANNOUNCEMENT_TARGET_TENANT_MODE, MESSAGE_CHANNEL, MESSAGE_PRIORITY } from '@panova/framework/enums'
import type { PageParams, PageResult } from '@panova/framework/service/types'
import type { MessageReceiverRuleResult, MessageSceneResult } from './message-scene.types'
import type { MessageAttachmentResult } from './message.types'
import type { UserContextOptionsResult } from './user.types'

// 公告管理和我的公告的接口类型，字段与后端一一对应

/** 公告的一条发布范围，只用接收人规则中的按 ID 选人和全体成员 */
export type AnnouncementScopeParams = Pick<MessageReceiverRuleResult, 'mode' | 'type' | 'ids' | 'includeChild'>

/** 公告附件，比站内信附件多返回文件类型 */
export interface AnnouncementAttachmentResult extends MessageAttachmentResult {
  mimeType?: string
}

/** 管理端的公告 */
export interface AnnouncementResult {
  id: string
  announcementNo?: string
  title: string
  summary?: string
  sectionCode?: string
  urgency: MESSAGE_PRIORITY
  publishDeptId?: string
  publishDeptName?: string
  /** 正文 HTML，只在详情返回 */
  content?: string
  /** 只在详情返回 */
  attachments?: AnnouncementAttachmentResult[]
  receiverScope: AnnouncementScopeParams[]
  lockReceiverFlag: boolean
  targetTenantMode?: ANNOUNCEMENT_TARGET_TENANT_MODE
  targetTenantIds?: string[]
  targetMemberType?: ANNOUNCEMENT_TARGET_MEMBER_TYPE
  readRequirement: ANNOUNCEMENT_READ_REQUIREMENT
  receiptDeadline?: string
  displayModes: ANNOUNCEMENT_DISPLAY_MODE[]
  topFlag: boolean
  topUntil?: string
  notifyChannels: MESSAGE_CHANNEL[]
  scheduledAt?: string
  /** 预约发布失败的原因，修正后重新发布 */
  publishError?: string
  expireAt?: string
  status: ANNOUNCEMENT_STATUS
  publishedAt?: string
  withdrawnAt?: string
  withdrawReason?: string
  createdByName?: string
  createdAt?: string
  updatedAt?: string
  version: number
}

/** 公告管理的筛选条件 */
export type AnnouncementSearchParams = Partial<Pick<AnnouncementResult, 'title' | 'announcementNo' | 'sectionCode'>> & {
  status?: ANNOUNCEMENT_STATUS | ''
}

/** 公告管理分页参数 */
export type AnnouncementPageParams = AnnouncementSearchParams & PageParams

/** 新建或修改公告后返回的 ID 与最新版本号 */
export interface AnnouncementSaveResult {
  id: string
  version: number
}

/** 新建公告参数 */
export type AnnouncementCreateParams = Pick<
  AnnouncementResult,
  | 'title'
  | 'summary'
  | 'sectionCode'
  | 'urgency'
  | 'publishDeptId'
  | 'publishDeptName'
  | 'receiverScope'
  | 'lockReceiverFlag'
  | 'targetTenantMode'
  | 'targetTenantIds'
  | 'targetMemberType'
  | 'readRequirement'
  | 'receiptDeadline'
  | 'displayModes'
  | 'topFlag'
  | 'topUntil'
  | 'notifyChannels'
  | 'scheduledAt'
  | 'expireAt'
> & {
  content: string
  attachmentFileIds: string[]
}

/** 修改公告参数 */
export type AnnouncementUpdateParams = AnnouncementCreateParams & Pick<AnnouncementResult, 'version'>

/** 撤回公告参数 */
export type AnnouncementWithdrawParams = {
  reason: string
} & Pick<AnnouncementResult, 'version'>

/** 提醒未读 */
export interface AnnouncementRemindParams {
  channels: MESSAGE_CHANNEL[]
  /** 本次提醒的标识，重复提交不会重复发送 */
  requestId: string
}

/** 阅读情况中的一个人 */
export interface AnnouncementReaderResult {
  userId: string
  userName: string
  account?: string
  /** false 表示已离开范围，只保留历史记录 */
  current: boolean
  readAt?: string
  receiptAt?: string
  overdue: boolean
}

/** 阅读明细筛选，只影响人员名单，汇总仍统计全部应读人员 */
export type AnnouncementStatsParams = PageParams & Partial<Pick<AnnouncementReaderResult, 'current' | 'overdue'>> & {
  keyword?: string
  read?: boolean
  receipt?: boolean
}

/** 阅读情况 */
export interface AnnouncementStatsResult {
  audienceCount: number
  readCount: number
  receiptCount: number
  overdueCount: number
  /** 锁定公告发布时的接收人数 */
  lockedCount?: number
  historyCount: number
  lastRemindAt?: string
  remindChannels: MESSAGE_CHANNEL[]
  readers: PageResult<AnnouncementReaderResult>
}

/** 平台公告可以投放的租户 */
export interface AnnouncementTenantResult {
  id: string
  name: string
}

/** 我能看到的一条公告 */
export type AnnouncementBoardResult = Pick<
  AnnouncementResult,
  | 'id'
  | 'announcementNo'
  | 'title'
  | 'summary'
  | 'sectionCode'
  | 'urgency'
  | 'publishDeptName'
  | 'content'
  | 'attachments'
  | 'readRequirement'
  | 'receiptDeadline'
  | 'displayModes'
  | 'expireAt'
> & {
  /** 当前是否置顶 */
  top: boolean
  /** 租户收到的平台公告 */
  platform: boolean
  publishedAt: string
  readAt?: string
  receiptAt?: string
}

/** 我的公告的筛选条件 */
export type AnnouncementBoardPageParams = Partial<Pick<AnnouncementResult, 'title' | 'sectionCode'>> & PageParams & {
  unread?: boolean
}

/** 公告编辑表单的下拉选项 */
export interface AnnouncementOptionsResult {
  /** 公告发布场景 */
  publishScene: MessageSceneResult
  /** 当前工作区的角色、组织、部门、岗位和有效成员 */
  receivers: UserContextOptionsResult
  /** 平台公告可投放的租户，租户工作区为空列表 */
  tenants: AnnouncementTenantResult[]
}
