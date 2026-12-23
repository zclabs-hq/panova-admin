import type { MESSAGE_CATEGORY, MESSAGE_CHANNEL, MESSAGE_VARIABLE_TYPE } from '@panova/framework/enums'

// 消息模板的接口类型，字段与后端一一对应

/** 一个渠道、一种语言的已保存内容，各渠道只使用自己的字段 */
export interface MessageTemplateContentResult {
  /** 站内信标题或邮件主题 */
  title?: string
  /** 站内信为纯文本，邮件为 HTML */
  body?: string
  /** 邮件正文的 Tiptap 文档，只用于继续编辑 */
  editorDocument?: Record<string, unknown>
  /** 短信预览文案 */
  preview?: string
  /** 短信服务商模板编号 */
  providerTemplateCode?: string
  /** 短信签名 */
  signName?: string
  /** 键为服务商参数名，值为场景变量名 */
  paramMapping?: Record<string, string>
}

/** 保存时提交的内容，字段与已保存内容相同 */
export type MessageTemplateContentParams = MessageTemplateContentResult

/** 按渠道、语言两级索引的模板内容 */
export type MessageTemplateContents<T> = Partial<Record<MESSAGE_CHANNEL, Record<string, T>>>

/** 模板中可以插入的变量 */
export interface MessageTemplateVariableResult {
  name: string
  type: MESSAGE_VARIABLE_TYPE
  /** 内置变量的显示名称，场景变量为空 */
  label?: string
  /** 示例值 */
  sample?: string
  maxLength?: number
  /** 系统自动填充的变量 */
  builtIn: boolean
}

/** 使用模板的场景：关联它的场景，以及以它为预置模板的场景 */
export interface MessageTemplateSceneResult {
  sceneCode: string
  /** 当前工作区的显示名称 */
  sceneName: string
  category: MESSAGE_CATEGORY
  /** 场景开启且账号可用的渠道 */
  channels: MESSAGE_CHANNEL[]
  /** 是否为该场景的默认模板 */
  defaultTemplate: boolean
}

/** 消息模板；列表不返回内容和变量，新建时的草稿没有 id、编码和版本号 */
export interface MessageTemplateResult {
  /** 草稿没有 ID */
  id?: string
  /** 模板编码，场景和发送接口按编码引用，创建后不能修改；草稿为空 */
  code?: string
  /** 模板名称，预置模板已按当前语言翻译 */
  name?: string
  remark?: string
  /** 场景定义引用的平台模板，由迁移脚本写入，不能删除 */
  preset: boolean
  /** 租户查看平台模板时为 true */
  readonly: boolean
  /** 使用它的场景，草稿中为新建模板的场景 */
  scenes: MessageTemplateSceneResult[]
  /** 须覆盖的渠道：关联它的场景，以及以它为默认模板的预置场景开启且账号可用的渠道 */
  channels: MESSAGE_CHANNEL[]
  locales: string[]
  defaultLocale: string
  /** 模板中短信配置所属的账号 */
  smsChannelCode?: string
  /** 场景使用的短信账号，保存时两者必须一致 */
  sceneSmsChannel?: string
  contents?: MessageTemplateContents<MessageTemplateContentResult>
  /** 使用它的场景共同声明的变量加内置变量 */
  variables?: MessageTemplateVariableResult[]
  updatedAt?: string
  version?: number
}

/** 场景配置可关联的模板 */
export interface MessageTemplateOptionResult {
  /** 查看模板时使用 */
  id: string
  /** 场景按编码关联 */
  code: string
  name: string
  /** 租户工作区中的平台模板，可以关联但不能修改 */
  platform: boolean
  locales: string[]
  smsChannelCode?: string
}

/** 新建模板的参数，新建后关联到当前工作区的该场景 */
export type MessageTemplateCreateParams = Pick<MessageTemplateResult, 'name' | 'remark' | 'locales' | 'defaultLocale' | 'smsChannelCode'> & {
  sceneCode: string
  /** 同一工作区内唯一，租户不能使用平台已有的编码 */
  code: string
  contents: MessageTemplateContents<MessageTemplateContentParams>
}

/** 修改模板的参数，整份替换模板 */
export type MessageTemplateUpdateParams = Omit<MessageTemplateCreateParams, 'sceneCode' | 'code'> & {
  /** 模板版本号 */
  version?: number
}

/** 后端用示例值渲染的结果 */
export interface MessageTemplatePreviewResult {
  channel: MESSAGE_CHANNEL
  locale: string
  /** 站内信标题或邮件主题 */
  title?: string
  /** 站内信正文，或套用布局后的完整邮件 HTML */
  body?: string
  /** 短信文案 */
  preview?: string
  /** 站内信正文或短信的字数 */
  length: number
  /** 短信计费条数 */
  segments: number
  /** 站内信是否超长被截断 */
  truncated: boolean
}

/** 预览编辑中的一个渠道、一种语言 */
export type MessageTemplatePreviewParams = Pick<MessageTemplatePreviewResult, 'channel' | 'locale' | 'title' | 'body' | 'preview'> & {
  /** 编辑已有模板时传入 */
  templateId?: string
  /** 新建模板时传入 */
  sceneCode?: string
}

/** 测试发送的外部地址 */
export interface MessageTemplateTestAddressParams {
  /** 只能是邮件或短信 */
  channel: MESSAGE_CHANNEL
  /** 邮箱或手机号 */
  address: string
}

/** 模板测试发送：用已保存的模板，按所选场景的渠道和变量，只发给选定的用户和地址 */
export type MessageTemplateTestParams = Pick<MessageTemplateResult, 'channels'> & {
  /** 关联了模板的场景 */
  sceneCode: string
  /** 内部用户，最多 5 位 */
  userIds: string[]
  /** 外部地址，最多 5 个，需要外部发送权限 */
  addresses: MessageTemplateTestAddressParams[]
  /** 变量取值，未填写的变量使用示例值 */
  variables: Record<string, string>
}
