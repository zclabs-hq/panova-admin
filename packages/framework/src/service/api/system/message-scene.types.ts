import type { CommonStatus, MESSAGE_CATEGORY, MESSAGE_CHANNEL, MESSAGE_PRIORITY, RECEIVER_RANGE, RECEIVER_RULE_MODE, RECEIVER_RULE_TYPE } from '@panova/framework/enums'
import type { MessageChannelResult } from './message-channel.types'
import type { MessageTemplateOptionResult } from './message-template.types'
import type { UserContextOptionsResult } from './user.types'

// 消息场景的接口类型，字段与后端一一对应

/** 消息场景中的业务相关人、外部联系人或扩展接收人选项 */
export interface MessageSceneOptionResult {
  code: string
  /** 按服务端语言翻译的名称 */
  name: string
}

/** 场景已开启的渠道 */
export interface MessageSceneChannelResult {
  channel: MESSAGE_CHANNEL
  /** 渠道账号编码；站内信不填，邮件不填时用默认邮件账号，短信必填 */
  channelCode?: string
  /** 账号是否存在且启用 */
  available: boolean
}

/** 场景开启的一个渠道 */
export type MessageSceneChannelParams = Pick<MessageSceneChannelResult, 'channel' | 'channelCode'>

/** 固定外部地址：已保存的地址只传 id，新地址只传明文 */
export interface MessageExternalAddressParams {
  id?: string
  address?: string
}

/** 已保存的固定外部地址，只返回脱敏值 */
export interface MessageExternalAddressResult {
  id: string
  mask: string
}

/** 已保存的接收人规则，只有与 type 相关的参数有值 */
export interface MessageReceiverRuleResult {
  mode: RECEIVER_RULE_MODE
  type: RECEIVER_RULE_TYPE
  /** 用户、角色、岗位、部门或组织 ID */
  ids?: string[]
  /** 人员基准、联系人或扩展接收人编码；操作人为 operator */
  base?: string
  /** 角色和岗位的范围限定 */
  range?: RECEIVER_RANGE
  /** 范围参照，DOCUMENT 表示单据所属组织或部门，其他值为人员基准编码 */
  rangeBase?: string
  /** 部门和组织是否包含下级 */
  includeChild?: boolean
  /** 部门负责人和直属上级向上的级数，1 到 5 */
  level?: number
  /** 固定外部地址的渠道 */
  channel?: MESSAGE_CHANNEL
  /** 外部联系人使用的渠道 */
  channels?: MESSAGE_CHANNEL[]
  addresses?: MessageExternalAddressResult[]
  /** 已删除、停用或离开工作区的引用 ID */
  invalidIds?: string[]
}

/** 保存或预览时提交的接收人规则 */
export type MessageReceiverRuleParams = Omit<MessageReceiverRuleResult, 'addresses' | 'invalidIds'> & {
  addresses?: MessageExternalAddressParams[]
}

/** 消息场景，代码注册的定义合并当前工作区的配置 */
export interface MessageSceneResult {
  sceneCode: string
  name: string
  /** 代码中声明的名称 */
  defaultName: string
  category: MESSAGE_CATEGORY
  priority: MESSAGE_PRIORITY
  status: CommonStatus
  /** 叠加平台状态后的实际状态，平台停用时租户无法启用 */
  effectiveStatus: CommonStatus
  /** 当前工作区是否保存过配置 */
  customized: boolean
  /** 安全通知不能停用 */
  canDisable: boolean
  /** 是否由发送调用指定接收人；为 true 时不配置接收人规则 */
  explicitReceivers: boolean
  /** 当前工作区可以开启的渠道 */
  availableChannels: MESSAGE_CHANNEL[]
  channels: MessageSceneChannelResult[]
  receiverRules: MessageReceiverRuleResult[]
  /** 规则可选的业务相关人类型，包含操作人 */
  relatedUsers: MessageSceneOptionResult[]
  contacts: MessageSceneOptionResult[]
  providers: MessageSceneOptionResult[]
  /** 场景是否声明会提供单据所属组织，用于限定接收人范围 */
  providesAnchorOrg: boolean
  /** 场景是否声明会提供单据所属部门，用于限定接收人范围 */
  providesAnchorDept: boolean
  /** 是否使用模板；手动发送每次填写正文，为 false */
  usesTemplates: boolean
  /** 租户的模板关联是否沿用平台 */
  templateInherited: boolean
  /** 场景定义引用的预置模板编码，始终可用；手动发送为空 */
  presetTemplateCode?: string
  /** 实际生效的关联模板编码，沿用平台时为平台的关联；不含预置模板 */
  templateCodes: string[]
  /** 实际生效的默认模板编码，为空表示使用预置模板 */
  defaultTemplateCode?: string
  /** 可用模板中不满足当前场景要求的模板；列表接口不检查，为空数组 */
  templateIssues: MessageSceneTemplateIssueResult[]
  remark?: string
  /** 配置记录 ID，未保存过配置时为空 */
  id?: string
  /** 未保存过配置时为空 */
  version?: number
}

/** 不满足当前场景要求的模板，通常是场景定义改了变量或渠道后模板没有跟着改 */
export interface MessageSceneTemplateIssueResult {
  /** 模板编码 */
  templateCode: string
  /** 不满足的原因，已按当前语言翻译 */
  reason: string
}

/** 修改场景配置的参数；首次保存时不传 id 与 version，编辑已有配置时两者必传 */
export type MessageSceneUpdateParams = Pick<MessageSceneResult, 'sceneCode' | 'name' | 'status' | 'defaultTemplateCode' | 'remark' | 'id' | 'version'> & {
  channels: MessageSceneChannelParams[]
  receiverRules: MessageReceiverRuleParams[]
  /** 关联的模板编码；租户不传表示沿用平台的关联，平台不传或为空表示只用预置模板 */
  templateCodes?: string[]
}

/** 预览时模拟的外部联系人 */
export interface MessageContactParams {
  name?: string
  email?: string
  phone?: string
}

/** 预览接收人的参数，规则取编辑中尚未保存的内容 */
export interface MessageReceiverPreviewParams {
  sceneCode: string
  receiverRules: MessageReceiverRuleParams[]
  /** 模拟相关人，键为人员基准编码 */
  related?: Record<string, string[]>
  operatorId?: string
  anchorOrgId?: string
  anchorDeptId?: string
  /** 模拟外部联系人，键为联系人编码 */
  contacts?: Record<string, MessageContactParams>
}

/** 预览得到的内部接收人 */
export interface MessageReceiverUserResult {
  id: string
  name: string
}

/** 预览得到的外部接收人，地址已脱敏 */
export interface MessageReceiverExternalResult {
  channel: MESSAGE_CHANNEL
  mask: string
  name?: string
  /** 来源规则序号，从 1 开始 */
  position?: number
}

/** 被跳过的规则或地址 */
export interface MessageReceiverIssueResult {
  /** 规则序号，从 1 开始 */
  position?: number
  message: string
}

/** 接收人预览结果 */
export interface MessageReceiverPreviewResult {
  users: MessageReceiverUserResult[]
  externals: MessageReceiverExternalResult[]
  issues: MessageReceiverIssueResult[]
}

/** 平台配置的渠道账号 */
export type MessageChannelOptionResult = Pick<MessageChannelResult, 'code' | 'name' | 'channelType'> & {
  defaultFlag: boolean
  enabled: boolean
}

/** 场景配置表单的下拉选项 */
export interface MessageSceneEditOptionsResult {
  /** 渠道账号，含停用的 */
  channels: MessageChannelOptionResult[]
  /** 当前工作区的角色、组织、部门、岗位和有效成员 */
  receivers: UserContextOptionsResult
  /** 可关联的模板，本工作区的在前，租户还有平台模板 */
  templates: MessageTemplateOptionResult[]
}
