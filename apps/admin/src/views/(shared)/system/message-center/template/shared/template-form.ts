import type {
  MessageTemplateContentParams,
  MessageTemplateContentResult,
  MessageTemplateContents,
  MessageTemplateCreateParams,
  MessageTemplatePreviewParams,
  MessageTemplateResult,
  MessageTemplateUpdateParams,
} from '@panova/framework/service/api'
import type { JSONContent, RichTextMode, RichTextPreset } from '@panova/rich-text'
import { MESSAGE_CHANNEL, MESSAGE_CHANNELS, MESSAGE_TEMPLATE_LOCALES } from '@panova/framework/enums'
import { isBlankRichText, richTextToPlainText } from '@panova/rich-text'
import { isPresent, toOptionalText } from '@panova/utils/value'

// 模板编辑表单：渠道 × 语言的内容草稿、各渠道的编辑字段，以及与接口参数的互转

/** 渠道在页面上的固定顺序 */

/** 可以插入变量的字段 */
export type EditorField = 'title' | 'body' | 'preview'

/** 一个编辑器字段 */
export interface EditorFieldConfig {
  field: EditorField
  /** 字段名称的翻译键 */
  labelKey: string
  mode: RichTextMode
  /** 富文本可用格式 */
  preset?: RichTextPreset
  /** 字数上限，富文本按去掉标签后的文字计；不限制时不显示字数 */
  max?: number
  /** 能否插入表格变量 */
  allowTable: boolean
}

/**
 * 已保存模板的 ID；后端把空的 ID 输出为空串，草稿没有 ID
 *
 * @param row 模板或草稿
 * @returns 模板 ID，草稿为 undefined
 */
export function savedTemplateId(row: Nullable<Pick<MessageTemplateResult, 'id'>>): string | undefined {
  const id = row?.id

  return isPresent(id)
    ? id
    : undefined
}

/** 预览时变量的范围：编辑已有模板传模板 ID，新建时传场景编码 */
export type TemplatePreviewTarget = Pick<MessageTemplatePreviewParams, 'templateId' | 'sceneCode'>

/** 模板列表的搜索条件；列表由接口一次返回全部模板，在页面内筛选 */
export interface TemplateSearch {
  /** 模板名称、编码，或使用它的场景的名称、编码，不区分大小写 */
  keyword: string
  /** 使用模板的场景编码，空串表示全部 */
  sceneCode: string
}

/**
 * 模板列表的空搜索条件
 *
 * @returns 不限条件的搜索值
 */
export function createTemplateSearch(): TemplateSearch {
  return { keyword: '', sceneCode: '' }
}

/**
 * 按搜索条件筛选模板，关键词匹配模板名称、编码或使用它的场景的名称、编码
 *
 * @param rows 接口返回的全部模板
 * @param search 已应用的搜索条件
 * @returns 符合条件的模板
 */
export function filterTemplates(rows: MessageTemplateResult[], search: TemplateSearch): MessageTemplateResult[] {
  const keyword = search.keyword.trim().toLowerCase()

  return rows.filter(row =>
    (keyword === ''
      || (row.name ?? '').toLowerCase().includes(keyword)
      || (row.code ?? '').toLowerCase().includes(keyword)
      || row.scenes.some(scene => scene.sceneName.toLowerCase().includes(keyword) || scene.sceneCode.toLowerCase().includes(keyword)))
    && (search.sceneCode === '' || row.scenes.some(scene => scene.sceneCode === search.sceneCode)),
  )
}

/**
 * 模板查询的缓存键前缀，模板页和测试发送共用；切换登录身份时缓存整体清空
 *
 * @returns 缓存键前缀
 */
export function templateQueryScope(): unknown[] {
  return ['message-template']
}

/**
 * 模板详情的缓存键，编辑抽屉和测试发送共用同一份缓存
 *
 * @param id 模板 ID
 * @returns 缓存键
 */
export function templateDetailKey(id: string): unknown[] {
  return [
    ...templateQueryScope(),
    'detail',
    id,
  ]
}

/**
 * 在场景中新建模板时草稿的缓存键
 *
 * @param sceneCode 场景编码
 * @param templateCode 作为新模板初始内容的模板编码，空串表示场景当前的默认模板
 * @returns 缓存键
 */
export function templateDraftKey(sceneCode: string, templateCode: string): unknown[] {
  return [
    ...templateQueryScope(),
    'draft',
    sceneCode,
    templateCode,
  ]
}

/** 模板编码的长度上限，与后端校验一致 */
export const TEMPLATE_CODE_MAX = 64

/** 模板编码格式：小写字母开头，由小写字母、数字、短横线组成，用点分段，与后端 SysMessageTemplateCreateDTO.CODE_PATTERN 一致 */
export const TEMPLATE_CODE_PATTERN = /^[a-z][a-z0-9-]*(?:\.[a-z0-9][a-z0-9-]*)*$/

/** 模板名称的长度上限，与后端校验一致 */
export const TEMPLATE_NAME_MAX = 100

/** 模板备注的长度上限，与后端校验一致 */
export const TEMPLATE_REMARK_MAX = 500

/** 短信服务商参数名的最大长度，与后端 MessageTemplateGuard 一致 */
export const SMS_PROVIDER_PARAM_MAX = 64

/** 站内信标题字数上限，与后端 MessageContentPolicy 一致 */
export const IN_APP_TITLE_MAX = 100

/** 企业即时通讯消息标题字数上限，与后端 MessageContentPolicy 一致 */
export const IM_TITLE_MAX = 128

/** 企业即时通讯消息正文字数上限，与后端 MessageContentPolicy 一致 */
export const IM_BODY_MAX = 4000

/**
 * 构建企业即时通讯渠道的编辑器字段（标题与 Markdown 正文）
 *
 * @returns 标题与正文编辑器字段配置
 */
function createImEditorFields(): EditorFieldConfig[] {
  return [
    {
      field: 'title',
      labelKey: 'page.system.messageTemplate.field.imTitle',
      mode: 'line',
      max: IM_TITLE_MAX,
      allowTable: false,
    },
    {
      field: 'body',
      labelKey: 'page.system.messageTemplate.field.imBody',
      mode: 'text',
      max: IM_BODY_MAX,
      allowTable: false,
    },
  ]
}

/** 各渠道的编辑器字段，都是必填；长度上限与后端 MessageContentPolicy 一致 */
export const EDITOR_FIELDS: Record<MESSAGE_CHANNEL, EditorFieldConfig[]> = {
  [MESSAGE_CHANNEL.IN_APP]: [
    {
      field: 'title',
      labelKey: 'page.system.messageTemplate.field.inAppTitle',
      mode: 'line',
      max: IN_APP_TITLE_MAX,
      allowTable: false,
    },
    {
      field: 'body',
      labelKey: 'page.system.messageTemplate.field.inAppBody',
      mode: 'rich',
      preset: 'basic',
      max: 500,
      allowTable: true,
    },
  ],
  [MESSAGE_CHANNEL.EMAIL]: [
    {
      field: 'title',
      labelKey: 'page.system.messageTemplate.field.emailSubject',
      mode: 'line',
      max: 200,
      allowTable: false,
    },
    {
      field: 'body',
      labelKey: 'page.system.messageTemplate.field.emailBody',
      mode: 'rich',
      allowTable: true,
    },
  ],
  [MESSAGE_CHANNEL.SMS]: [
    {
      field: 'preview',
      labelKey: 'page.system.messageTemplate.field.smsPreview',
      mode: 'text',
      max: 500,
      allowTable: false,
    },
  ],
  [MESSAGE_CHANNEL.WECOM]: createImEditorFields(),
  [MESSAGE_CHANNEL.FEISHU]: createImEditorFields(),
  [MESSAGE_CHANNEL.DINGTALK]: createImEditorFields(),
}

/** 短信除预览文案外还必须填写的服务商字段 */
const SMS_PROVIDER_FIELDS: TemplateContentIssue['field'][] = ['providerTemplateCode', 'signName']

/** 短信服务商参数与场景变量的一行对应 */
export interface TemplateParamRow {
  /** 服务商模板中的参数名 */
  param: string
  /** 场景变量名 */
  variable: string
}

/** 一个渠道、一种语言的编辑内容；各渠道只使用自己的字段，短信参数映射在表单中按行编辑 */
export type TemplateContentForm = Required<Pick<
  MessageTemplateContentResult,
  'title' | 'body' | 'preview' | 'providerTemplateCode' | 'signName'
>> & {
  /** 邮件正文的编辑器文档 */
  editorDocument?: JSONContent
  /** 短信参数映射 */
  paramMapping: TemplateParamRow[]
}

/**
 * 模板编辑表单：渠道为关联场景开启的渠道加上模板中已有内容的渠道；
 * 内容按渠道、语言两级存放，取消选择的语言也保留，便于重新勾选时找回
 */
export type TemplateForm = Pick<MessageTemplateResult, 'locales' | 'defaultLocale' | 'channels'> & {
  /** 新建时填写，已保存的模板不能修改 */
  code: string
  name: string
  remark: string
  contents: MessageTemplateContents<TemplateContentForm>
}

/** 一处未填写的必填内容 */
export interface TemplateContentIssue {
  channel: MESSAGE_CHANNEL
  locale: string
  /** 缺少的字段 */
  field: 'title' | 'body' | 'preview' | 'providerTemplateCode' | 'signName'
}

/**
 * 空白内容
 *
 * @returns 各字段为空的内容
 */
export function emptyContent(): TemplateContentForm {
  return {
    title: '',
    body: '',
    preview: '',
    providerTemplateCode: '',
    signName: '',
    paramMapping: [],
  }
}

/**
 * 接口返回的内容转为表单内容
 *
 * @param content 已保存的内容
 * @returns 表单内容
 */
function toContentForm(content?: MessageTemplateContentResult): TemplateContentForm {
  return {
    title: content?.title ?? '',
    body: content?.body ?? '',
    editorDocument: content?.editorDocument,
    preview: content?.preview ?? '',
    providerTemplateCode: content?.providerTemplateCode ?? '',
    signName: content?.signName ?? '',
    paramMapping: Object.entries(content?.paramMapping ?? {}).map(([param, variable]) => ({ param, variable })),
  }
}

/**
 * 模板详情或新建草稿转为编辑表单
 *
 * @param template 模板或草稿
 * @returns 表单值
 */
export function pickTemplateForm(template: MessageTemplateResult): TemplateForm {
  const savedContents = template.contents ?? {}

  const channels = MESSAGE_CHANNELS.filter(channel => template.channels.includes(channel) || savedContents[channel] != null)

  // 各渠道的表单内容，所有语言都补齐，切换语言时不丢已填内容
  const contents: TemplateForm['contents'] = Object.fromEntries(channels.map(channel => [
    channel,
    Object.fromEntries(MESSAGE_TEMPLATE_LOCALES.map(locale => [
      locale,
      toContentForm(savedContents[channel]?.[locale]),
    ])),
  ]))

  return {
    code: template.code ?? '',
    name: template.name ?? '',
    remark: template.remark ?? '',
    locales: MESSAGE_TEMPLATE_LOCALES.filter(locale => template.locales.includes(locale)),
    defaultLocale: template.defaultLocale,
    channels,
    contents,
  }
}

/**
 * 表单内容转为接口参数，各渠道只提交自己的字段
 *
 * @param channel 渠道
 * @param content 表单内容
 * @returns 接口参数
 */
function toContentParams(channel: MESSAGE_CHANNEL, content: TemplateContentForm): MessageTemplateContentParams {
  if (channel === MESSAGE_CHANNEL.SMS) {
    return {
      preview: content.preview,
      providerTemplateCode: toOptionalText(content.providerTemplateCode),
      signName: toOptionalText(content.signName),
      paramMapping: Object.fromEntries(content.paramMapping
        .filter(row => row.param.trim() !== '' && row.variable !== '')
        .map(row => [
          row.param.trim(),
          row.variable,
        ])),
    }
  }
  return {
    title: content.title,
    body: content.body,
    editorDocument: channel === MESSAGE_CHANNEL.EMAIL
      ? content.editorDocument
      : undefined,
  }
}

/**
 * 模板使用的短信账号：关联场景开启短信时跟随场景账号，否则用模板自己保存的账号
 *
 * @param template 模板
 * @returns 短信账号编码，没有时为 undefined
 */
export function templateSmsAccount(template: MessageTemplateResult): string | undefined {
  return toOptionalText(template.channels.includes(MESSAGE_CHANNEL.SMS)
    ? template.sceneSmsChannel
    : template.smsChannelCode)
}

/**
 * 表单转为修改参数：只提交已选语言；关联场景开启短信时使用场景的短信账号
 *
 * @param form 表单值
 * @param template 读取时的模板
 * @returns 修改参数
 */
export function toUpdateParams(form: TemplateForm, template: MessageTemplateResult): MessageTemplateUpdateParams {
  const contents: MessageTemplateContents<MessageTemplateContentParams> = {}

  for (const channel of form.channels) {
    contents[channel] = Object.fromEntries(form.locales.map(locale =>
      [
        locale,
        toContentParams(channel, form.contents[channel]?.[locale] ?? emptyContent()),
      ]))
  }
  return {
    name: form.name.trim(),
    remark: toOptionalText(form.remark),
    locales: form.locales,
    defaultLocale: form.defaultLocale,
    contents,
    smsChannelCode: templateSmsAccount(template),
    version: template.version,
  }
}

/**
 * 表单转为新建参数，新模板关联到草稿所属的场景
 *
 * @param form 表单值
 * @param draft 新建时读取的草稿
 * @returns 新建参数
 */
export function toCreateParams(form: TemplateForm, draft: MessageTemplateResult): MessageTemplateCreateParams {
  const { version: _version, ...rest } = toUpdateParams(form, draft)

  return {
    ...rest,
    sceneCode: draft.scenes[0]?.sceneCode ?? '',
    code: form.code.trim(),
  }
}

/**
 * 找出关联场景开启的渠道中未填写的必填内容；格式、长度和变量由后端校验
 *
 * @param form 表单值
 * @param openChannels 关联场景开启的渠道
 * @returns 缺少的内容，按渠道和语言顺序排列
 */
export function findMissingContents(form: TemplateForm, openChannels: MESSAGE_CHANNEL[]): TemplateContentIssue[] {
  const issues: TemplateContentIssue[] = []

  // 1. 只检查关联场景开启的渠道，按所选语言逐组检查
  for (const channel of form.channels.filter(item => openChannels.includes(item))) {
    for (const locale of form.locales) {
      const content = form.contents[channel]?.[locale] ?? emptyContent()

      // 2. 普通字段检查去除空白后的内容，富文本按实际文字判断是否为空
      for (const config of EDITOR_FIELDS[channel]) {
        const value = content[config.field]

        if (config.mode === 'rich'
          ? isBlankRichText(value)
          : value.trim() === '') {
          issues.push({ channel, locale, field: config.field })
        }
      }

      // 3. 短信渠道还要补查服务商要求的模板字段
      if (channel === MESSAGE_CHANNEL.SMS) {
        for (const field of SMS_PROVIDER_FIELDS) {
          if (content[field].trim() === '') {
            issues.push({ channel, locale, field })
          }
        }
      }
    }
  }
  return issues
}

/**
 * 字段字数，按 Unicode 码点计算，与后端 MessageContentPolicy.length 一致；富文本只算文字
 *
 * @param config 字段配置
 * @param value 字段内容
 * @returns 字数
 */
export function fieldLength(config: EditorFieldConfig, value: string) {
  return [
    ...(config.mode === 'rich'
      ? richTextToPlainText(value)
      : value),
  ].length
}

/**
 * 语言名称的翻译键，和界面语言切换共用 `locale.*`；语言代码中的连字符不能直接作为键名
 *
 * @param locale 语言代码，如 zh-CN
 * @returns 翻译键
 */
export function localeLabelKey(locale: string) {
  return `locale.${locale.replace('-', '')}`
}

/**
 * 表单是否改过已保存的模板；邮件编辑器文档由编辑器重新生成，不参与比较，正文 HTML 已能反映修改
 *
 * @param form 表单值
 * @param template 读取时的模板
 * @returns 有未保存的修改时为 true
 */
export function isTemplateChanged(form: TemplateForm, template: MessageTemplateResult): boolean {
  /**
   * 去掉编辑器文档后序列化
   *
   * @param value 表单值
   * @returns 比较用的字符串
   */
  const normalize = (value: TemplateForm) => JSON.stringify(toUpdateParams(value, template), (key, item: unknown) => (key === 'editorDocument'
    ? undefined
    : item))

  return normalize(form) !== normalize(pickTemplateForm(template))
}
