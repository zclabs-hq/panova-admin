import type { DictExtraRecord } from '@panova/framework/lib/dict'
import type { ReceiverRuleDraft } from '@panova/framework/mechanisms/receiver-rule'
import type {
  AnnouncementCreateParams,
  AnnouncementResult,
  AnnouncementScopeParams,
  MessageAttachmentResult,
} from '@panova/framework/service/api'
import { ANNOUNCEMENT_DISPLAY_MODE, ANNOUNCEMENT_READ_REQUIREMENT, ANNOUNCEMENT_TARGET_MEMBER_TYPE, ANNOUNCEMENT_TARGET_TENANT_MODE, MESSAGE_CHANNEL, MESSAGE_CHANNELS, MESSAGE_PRIORITY, RECEIVER_RULE_MODE, RECEIVER_RULE_TYPE } from '@panova/framework/enums'
import { toBusinessDateTime, toOptionalInstantString } from '@panova/framework/lib/dayjs'
import { isPresent, toOptionalText } from '@panova/utils/value'
import { z } from 'zod'

// 公告表单与接口参数之间的转换，纯函数，不含响应式

/** 公告发布范围可以使用的规则类型 */
export const ANNOUNCEMENT_RULE_TYPES = [
  RECEIVER_RULE_TYPE.ALL,
  RECEIVER_RULE_TYPE.USER,
  RECEIVER_RULE_TYPE.ROLE,
  RECEIVER_RULE_TYPE.POSITION,
  RECEIVER_RULE_TYPE.DEPT,
  RECEIVER_RULE_TYPE.ORG,
]

/** 可选的附加展示方式，公告栏始终包含 */
export const ANNOUNCEMENT_EXTRA_DISPLAY_MODES = [ANNOUNCEMENT_DISPLAY_MODE.POPUP, ANNOUNCEMENT_DISPLAY_MODE.BANNER]

/** 附件数量上限，与后端一致 */
export const ANNOUNCEMENT_ATTACHMENT_MAX = 20

/** 标题字数上限，表单校验和输入框共用 */
export const ANNOUNCEMENT_TITLE_MAX = 200

/** 摘要字数上限，表单校验和输入框共用 */
export const ANNOUNCEMENT_SUMMARY_MAX = 500

/** 平台公告不投放租户时的选项值 */
export const NO_TARGET = ''

/** 栏目字典的推荐设置，来自字典项扩展字段中以 recommend 开头的平铺键，见 toSectionRecommend */
export type SectionRecommend = Partial<Pick<AnnouncementResult, 'readRequirement' | 'urgency' | 'displayModes'>> & {
  lockReceiver?: boolean
}

/** 表单中的一个附件；文件已删除或无权使用时 available 为 false，保存前需要移除 */
export type AnnouncementAttachmentDraft = Required<Pick<MessageAttachmentResult, 'id' | 'name' | 'available'>>

/** 公告编辑表单的字段结构，校验文案在 form/schema.ts 中补充 */
export const announcementFormSchema = z.object({
  title: z.string(),
  summary: z.string(),
  sectionCode: z.string(),
  urgency: z.enum(MESSAGE_PRIORITY),
  publishDeptId: z.string(),
  /** 富文本 HTML */
  content: z.string(),
  attachments: z.array(z.custom<AnnouncementAttachmentDraft>()),
  receiverScope: z.array(z.custom<ReceiverRuleDraft>()),
  lockReceiver: z.boolean(),
  /** 平台公告投放的租户范围，空字符串表示不投放 */
  targetTenantMode: z.union([
    z.enum(ANNOUNCEMENT_TARGET_TENANT_MODE),
    z.literal(NO_TARGET),
  ]),
  targetTenantIds: z.array(z.string()),
  targetMemberType: z.enum(ANNOUNCEMENT_TARGET_MEMBER_TYPE),
  readRequirement: z.enum(ANNOUNCEMENT_READ_REQUIREMENT),
  /** 以下时间均为选择器的本地日期时间文本，空字符串表示不设置 */
  receiptDeadline: z.string(),
  displayModes: z.array(z.enum(ANNOUNCEMENT_DISPLAY_MODE)),
  top: z.boolean(),
  topUntil: z.string(),
  notifyChannels: z.array(z.enum(MESSAGE_CHANNEL)),
  scheduledAt: z.string(),
  expireAt: z.string(),
})

/** 公告编辑表单 */
export type AnnouncementForm = z.infer<typeof announcementFormSchema>

/**
 * 新表单：所有人可见、站内提醒、无阅读要求
 *
 * @returns 表单初始值
 */
export function emptyAnnouncementForm(): AnnouncementForm {
  return {
    title: '',
    summary: '',
    sectionCode: '',
    urgency: MESSAGE_PRIORITY.NORMAL,
    publishDeptId: '',
    content: '',
    attachments: [],
    receiverScope: [
      { mode: RECEIVER_RULE_MODE.INCLUDE, type: RECEIVER_RULE_TYPE.ALL },
    ],
    lockReceiver: false,
    targetTenantMode: NO_TARGET,
    targetTenantIds: [],
    targetMemberType: ANNOUNCEMENT_TARGET_MEMBER_TYPE.ALL_MEMBERS,
    readRequirement: ANNOUNCEMENT_READ_REQUIREMENT.NONE,
    receiptDeadline: '',
    displayModes: [],
    top: false,
    topUntil: '',
    notifyChannels: [MESSAGE_CHANNEL.IN_APP],
    scheduledAt: '',
    expireAt: '',
  }
}

/**
 * 接口时间转为选择器文本
 *
 * @param value 接口返回的时间点
 * @returns 本地日期时间文本，空值为空字符串
 */
function toPickerValue(value?: string): string {
  return value
    ? toBusinessDateTime(value)
    : ''
}

/**
 * 附件结果转为表单附件
 *
 * @param attachment 接口返回的附件
 * @returns 表单附件
 */
function toAttachmentDraft(attachment: MessageAttachmentResult): AnnouncementAttachmentDraft {
  return {
    id: attachment.id,
    name: isPresent(attachment.name)
      ? attachment.name
      : attachment.id,
    available: attachment.available,
  }
}

/**
 * 公告详情转为编辑表单；再次编辑时保留已保存的文档和发布范围
 *
 * @param row 公告详情
 * @returns 表单值
 */
export function toAnnouncementForm(row: AnnouncementResult): AnnouncementForm {
  return {
    title: row.title,
    summary: row.summary ?? '',
    sectionCode: row.sectionCode ?? '',
    urgency: row.urgency,
    publishDeptId: row.publishDeptId ?? '',
    content: row.content ?? '',
    attachments: (row.attachments ?? []).map(toAttachmentDraft),
    receiverScope: row.receiverScope.map(rule => ({
      ...rule,
      ids: rule.ids
        ? [...rule.ids]
        : undefined,
    })),
    lockReceiver: row.lockReceiverFlag,
    targetTenantMode: row.targetTenantMode ?? NO_TARGET,
    targetTenantIds: [
      ...(row.targetTenantIds ?? []),
    ],
    // 未投放租户时后端返回空字符串，按默认的全部成员处理
    targetMemberType: row.targetMemberType || ANNOUNCEMENT_TARGET_MEMBER_TYPE.ALL_MEMBERS,
    readRequirement: row.readRequirement,
    receiptDeadline: toPickerValue(row.receiptDeadline),
    displayModes: row.displayModes.filter(mode => mode !== ANNOUNCEMENT_DISPLAY_MODE.BOARD),
    top: row.topFlag,
    topUntil: toPickerValue(row.topUntil),
    notifyChannels: [...row.notifyChannels],
    scheduledAt: toPickerValue(row.scheduledAt),
    expireAt: toPickerValue(row.expireAt),
  }
}

/**
 * 发布范围规则转为提交参数，只保留公告支持的字段
 *
 * @param rule 规则
 * @returns 提交参数
 */
function toScopeParams(rule: ReceiverRuleDraft): AnnouncementScopeParams {
  return {
    mode: rule.mode,
    type: rule.type,
    ids: rule.type === RECEIVER_RULE_TYPE.ALL
      ? undefined
      : rule.ids,
    includeChild: rule.includeChild,
  }
}

/** 表单之外决定提交参数的条件 */
export interface AnnouncementParamsOptions {
  /** 能否投放到租户；不能投放时不提交投放字段 */
  targetTenants: boolean
  /** 发布部门名称 */
  publishDeptName?: string
}

/**
 * 表单转为提交参数；不能投放到租户时不提交投放字段，统一回执截止只在锁定且需回执时提交
 *
 * @param form 表单值
 * @param options 投放能力和发布部门名称
 * @returns 提交参数
 */
export function toAnnouncementParams(form: AnnouncementForm, options: AnnouncementParamsOptions): AnnouncementCreateParams {
  const { targetTenants, publishDeptName } = options

  const targetTenantMode = targetTenants && form.targetTenantMode !== NO_TARGET
    ? form.targetTenantMode
    : undefined

  const targeted = targetTenantMode != null

  const deadlineAllowed = form.lockReceiver && form.readRequirement === ANNOUNCEMENT_READ_REQUIREMENT.RECEIPT

  return {
    title: form.title.trim(),
    summary: toOptionalText(form.summary),
    sectionCode: form.sectionCode ? form.sectionCode : undefined,
    urgency: form.urgency,
    publishDeptId: form.publishDeptId ? form.publishDeptId : undefined,
    publishDeptName,
    content: form.content,
    attachmentFileIds: form.attachments.map(item => item.id),
    receiverScope: form.receiverScope.map(toScopeParams),
    lockReceiverFlag: form.lockReceiver,
    targetTenantMode,
    targetTenantIds: targetTenantMode === ANNOUNCEMENT_TARGET_TENANT_MODE.SPECIFIED
      ? form.targetTenantIds
      : undefined,
    targetMemberType: targeted ? form.targetMemberType : undefined,
    readRequirement: form.readRequirement,
    receiptDeadline: deadlineAllowed
      ? toOptionalInstantString(form.receiptDeadline)
      : undefined,
    displayModes: [ANNOUNCEMENT_DISPLAY_MODE.BOARD, ...form.displayModes],
    topFlag: form.top,
    topUntil: form.top
      ? toOptionalInstantString(form.topUntil)
      : undefined,
    notifyChannels: MESSAGE_CHANNELS.filter(channel => form.notifyChannels.includes(channel)),
    scheduledAt: toOptionalInstantString(form.scheduledAt),
    expireAt: toOptionalInstantString(form.expireAt),
  }
}

/**
 * 读取栏目扩展字段中的推荐阅读、接收人锁定、紧急程度和展示方式
 *
 * @param extra 已解析的扩展字段
 * @returns 推荐设置，没有时为空对象
 */
export function toSectionRecommend(extra: DictExtraRecord): SectionRecommend {
  const modes = new Set(String(extra.recommendDisplayModes ?? '').split(',').map(item => item.trim()))

  return {
    readRequirement: Object.values(ANNOUNCEMENT_READ_REQUIREMENT).find(item => item === extra.recommendReadRequirement),
    lockReceiver: typeof extra.recommendLockReceiver === 'boolean'
      ? extra.recommendLockReceiver
      : undefined,
    urgency: Object.values(MESSAGE_PRIORITY).find(item => item === extra.recommendUrgency),
    displayModes: extra.recommendDisplayModes == null
      ? undefined
      : ANNOUNCEMENT_EXTRA_DISPLAY_MODES.filter(mode => modes.has(mode)),
  }
}
