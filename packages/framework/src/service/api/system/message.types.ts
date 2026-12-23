import type { MESSAGE_CATEGORY, MESSAGE_CHANNEL, MESSAGE_DELIVERY_STATUS, MESSAGE_PRIORITY, MESSAGE_SOURCE_TYPE, MESSAGE_STATUS, WorkspaceType } from '@panova/framework/enums'
import type { BaseVO, PageParams } from '@panova/framework/service/types'
import type { MessageChannelOptionResult, MessageReceiverRuleParams, MessageSceneResult } from './message-scene.types'
import type { UserContextOptionsResult } from './user.types'

// 发送记录、手动发送和测试发送的接口类型，字段与后端一一对应

/** 消息与公告详情共用的附件字段 */
export interface MessageAttachmentResult {
  id: string
  name?: string
  sizeBytes?: number
  /** 文件已删除或不属于消息所在工作区时为 false */
  available: boolean
}

/** 发送记录的一行，对应一次业务通知、公告通知或手动发送 */
export interface MessageResult extends BaseVO {
  tenantId?: string
  tenantName?: string
  writable: boolean
  sourceType: MESSAGE_SOURCE_TYPE
  sceneCode: string
  /** 场景在当前工作区的名称 */
  sceneName?: string
  category: MESSAGE_CATEGORY
  priority: MESSAGE_PRIORITY
  /** 消息主表保存的具体标题，尚未生成时为空 */
  title?: string
  /** 本次选择的渠道，业务消息未指定时为空 */
  requestedChannels?: MESSAGE_CHANNEL[]
  /** 计划发送时间 */
  sendAt: string
  /** 最近一次成功发送时间，尚未发送时为空 */
  sentAt?: string
  status: MESSAGE_STATUS
  receiverCount: number
  successCount: number
  failedCount: number
  lastError?: string
}

/** 发送记录的筛选条件，标题按列表显示的具体标题模糊匹配 */
export type MessageSearchParams = Pick<MessageResult, 'title'> & {
  workspace?: WorkspaceType
  tenantId?: string
  sourceType?: '' | MESSAGE_SOURCE_TYPE
  status?: '' | MESSAGE_STATUS
}

/** 发送记录分页参数 */
export type MessagePageParams = MessageSearchParams & PageParams

/** 一个接收人在一个渠道上的投递 */
export interface MessageDeliveryResult {
  id: string
  channel: MESSAGE_CHANNEL
  userId?: string
  receiverName?: string
  /** 邮箱或手机号的脱敏值 */
  addressMask?: string
  locale?: string
  title?: string
  summary?: string
  /** 实际使用的渠道账号 */
  channelCode?: string
  status: MESSAGE_DELIVERY_STATUS
  attemptCount: number
  /** 下次重试时间 */
  nextAttemptAt?: string
  sentAt?: string
  /** 服务商返回的消息编号，排查投递问题时与服务商后台对照 */
  providerMessageId?: string
  /** 最近一次错误，跳过时为跳过原因 */
  lastError?: string
  readAt?: string
  createdAt?: string
}

/** 一个接收人及其在各渠道的投递 */
export type MessageDeliveryReceiverResult = Pick<MessageDeliveryResult, 'userId' | 'receiverName'> & {
  /** 内部用户为 user:ID，外部地址为 external:摘要 */
  receiverKey: string
  /** 内部用户的账号 */
  account?: string
  /** 按渠道排列 */
  deliveries: MessageDeliveryResult[]
}

/** 投递明细的筛选条件 */
export interface MessageDeliverySearchParams {
  /** 接收人名称、账号，或完整邮箱、手机号 */
  keyword?: string
  channel?: '' | MESSAGE_CHANNEL
  status?: '' | MESSAGE_DELIVERY_STATUS
  /** 只看有失败、结果未知或未发送投递的接收人 */
  abnormal?: boolean
}

/** 投递明细分页参数 */
export type MessageDeliveryPageParams = MessageDeliverySearchParams & PageParams

/** 某个渠道、某种状态的投递数 */
export type MessageDeliveryCountResult = Pick<MessageDeliveryResult, 'channel' | 'status'> & {
  count: number
}

/** 一条投递的完整地址 */
export interface MessageDeliveryAddressResult {
  /** 完整邮箱或手机号 */
  value: string
}

/** 投递统计 */
export interface MessageDeliveryStatsResult {
  /** 接收人数 */
  receivers: number
  counts: MessageDeliveryCountResult[]
}

/** 修改手动预约发送时间的参数 */
export type MessageRescheduleParams = Pick<MessageResult, 'sendAt' | 'version'>

/** 手动发送的参数；sendAt 为空时立即发送 */
export type MessageManualSendParams = Partial<Pick<MessageResult, 'sendAt'>> & {
  title: string
  /** 富文本 HTML，后端保存前清洗 */
  content: string
  channels: MESSAGE_CHANNEL[]
  receiverRules: MessageReceiverRuleParams[]
  /** 短信配置，选择短信渠道时必填 */
  sms?: MessageManualSmsParams
}

/** 手动发送短信：只能使用服务商已审核的模板 */
export interface MessageManualSmsParams {
  channelCode: string
  templateCode: string
  signName: string
  /** 模板参数，按服务商模板中的参数名填写 */
  params: Record<string, string>
}

/** 手动发送表单的下拉选项 */
export interface MessageManualSendOptionsResult {
  /** 手动发送场景 */
  scene: MessageSceneResult
  /** 当前工作区的角色、组织、部门、岗位和有效成员 */
  receivers: UserContextOptionsResult
  /** 渠道账号，含停用的 */
  channels: MessageChannelOptionResult[]
}
