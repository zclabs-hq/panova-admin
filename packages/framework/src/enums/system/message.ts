import { MESSAGE_CHANNEL, MESSAGE_STATUS } from '../generated'

/** 全部消息渠道，按这个顺序展示和提交 */
export const MESSAGE_CHANNELS = Object.freeze([
  MESSAGE_CHANNEL.IN_APP,
  MESSAGE_CHANNEL.EMAIL,
  MESSAGE_CHANNEL.SMS,
  MESSAGE_CHANNEL.WECOM,
  MESSAGE_CHANNEL.FEISHU,
  MESSAGE_CHANNEL.DINGTALK,
])

/** 发往站外渠道的类型，需要绑定发送账号 */
export const EXTERNAL_MESSAGE_CHANNELS = Object.freeze([
  MESSAGE_CHANNEL.EMAIL,
  MESSAGE_CHANNEL.SMS,
  MESSAGE_CHANNEL.WECOM,
  MESSAGE_CHANNEL.FEISHU,
  MESSAGE_CHANNEL.DINGTALK,
])

/** 支持直接填写外部地址（邮箱或手机号）的渠道 */
export const DIRECT_ADDRESS_MESSAGE_CHANNELS = Object.freeze([MESSAGE_CHANNEL.EMAIL, MESSAGE_CHANNEL.SMS])

/** 企业即时通讯消息渠道（企业微信、飞书、钉钉） */
export const IM_MESSAGE_CHANNELS = Object.freeze([MESSAGE_CHANNEL.WECOM, MESSAGE_CHANNEL.FEISHU, MESSAGE_CHANNEL.DINGTALK])

/** 短信模板编号和签名的长度上限，与后端模板及手动发送校验一致 */
export const SMS_PROVIDER_FIELD_MAX = 200

/** 范围参照为单据所属组织或部门时的取值 */
export const RECEIVER_RANGE_DOCUMENT = 'DOCUMENT'

/** 系统提供的操作人基准编码 */
export const RECEIVER_OPERATOR = 'operator'

/** 审批提供的发起人基准编码，同后端 `FlowReceiverRule.BASE_INITIATOR` */
export const RECEIVER_BASE_INITIATOR = 'initiator'

/** 模板支持的语言，同后端 `MessageTemplateGuard.SUPPORTED_LOCALES` */
export const MESSAGE_TEMPLATE_LOCALES = Object.freeze(['zh-CN', 'en-US'])

/** 可以取消的消息状态，与后端 `MessageStatus.CANCELABLE` 一致 */
export const MESSAGE_CANCELABLE_STATUSES = Object.freeze([MESSAGE_STATUS.SCHEDULED, MESSAGE_STATUS.PENDING])
