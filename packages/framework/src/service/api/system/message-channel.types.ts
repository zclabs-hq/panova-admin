import type { CommonStatus, MESSAGE_CHANNEL, MessageChannelFieldType } from '@panova/framework/enums'
import type { BaseVO, PageParams, StatusSearchValue } from '@panova/framework/service/types'

// 消息渠道账号的接口类型，字段与后端 SysMessageChannel* 一一对应，仅平台工作区可用

/** 驱动的一个配置项，与 `SysMessageChannelDriverVO.Field` 对应 */
export interface MessageChannelDriverFieldResult {
  key: string
  type: MessageChannelFieldType
  required: boolean
  /** 是否为密钥字段；密钥值可提交，查询时不返回 */
  secret: boolean
  defaultValue: Nullable<string>
  /** SELECT 类型的可选值 */
  options: string[]
  /** 条件显示所依赖的配置键，为空表示始终显示 */
  visibleWhenKey?: Nullable<string>
  /** 条件显示所依赖的配置取值 */
  visibleWhenValue?: Nullable<string>
}

/** 已安装的渠道驱动及其配置项 */
export interface MessageChannelDriverResult {
  provider: string
  /** 驱动提供的渠道类型 */
  channelType: MESSAGE_CHANNEL
  fields: MessageChannelDriverFieldResult[]
}

/** 渠道账号，不含密钥内容 */
export interface MessageChannelResult extends BaseVO {
  code: string
  name: string
  channelType: MESSAGE_CHANNEL
  provider: string
  /** 已保存的普通配置项 */
  config: Record<string, string>
  /** 已保存的密钥字段名，留空可保留原值 */
  secretKeys: string[]
  /** 1 表示该渠道类型的默认账号 */
  isDefault: 0 | 1
  /** 每分钟发送上限，为空时不限 */
  rateLimit?: Nullable<number>
  status: CommonStatus
  remark?: Nullable<string>
  /** 对应驱动插件是否已安装 */
  providerAvailable: boolean
}

/** 渠道账号查询条件 */
export type MessageChannelSearchParams = Pick<MessageChannelResult, 'provider'> & {
  /** 名称或账号编码 */
  keyword: string
  channelType: '' | MESSAGE_CHANNEL
  status: StatusSearchValue
}

/** 渠道账号分页参数 */
export type MessageChannelPageParams = MessageChannelSearchParams & PageParams

/** 新建渠道账号 */
export type MessageChannelCreateParams = Pick<MessageChannelResult, 'code' | 'name' | 'provider' | 'config' | 'rateLimit' | 'remark'>

/** 修改渠道账号：编码和驱动不可改，密钥留空保持原值 */
export type MessageChannelUpdateParams = Pick<MessageChannelResult, 'id' | 'name' | 'config' | 'rateLimit' | 'remark'> & {
  version: number
  /** 需要清除原值的可选密钥 */
  clearedSecrets: string[]
}

/** 连接测试：编辑已有账号时传 id，未填写的密钥沿用原值 */
export type MessageChannelTestParams = Partial<Pick<MessageChannelResult, 'id' | 'provider'>> & Pick<MessageChannelUpdateParams, 'config' | 'clearedSecrets'>
