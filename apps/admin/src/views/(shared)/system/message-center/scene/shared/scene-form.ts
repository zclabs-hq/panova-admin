import type { MESSAGE_CATEGORY, MESSAGE_CHANNEL } from '@panova/framework/enums'
import type { ReceiverRuleCandidates, ReceiverRuleDraft } from '@panova/framework/mechanisms/receiver-rule'
import type {
  MessageContactParams,
  MessageReceiverRuleParams,
  MessageReceiverRuleResult,
  MessageSceneChannelParams,
  MessageSceneResult,
  MessageSceneUpdateParams,
} from '@panova/framework/service/api'
import type { StatusSearchValue } from '@panova/framework/service/types'
import { COMMON_STATUS, DIRECT_ADDRESS_MESSAGE_CHANNELS, MESSAGE_CHANNELS, RECEIVER_RANGE_DOCUMENT } from '@panova/framework/enums'
import { commonStatusField } from '@panova/framework/lib/form'
import { t } from '@panova/framework/locales'
import { toOptionalText } from '@panova/utils/value'
import { z } from 'zod'

// 场景表单与接口参数之间的转换，纯函数，不含响应式

/** 场景列表的搜索条件；列表由接口一次返回全部场景，在页面内筛选 */
export interface SceneSearch {
  /** 场景名称或编码，不区分大小写 */
  keyword: string
  /** 分类，空串表示全部 */
  category: MESSAGE_CATEGORY | ''
  /** 实际生效的状态，空串表示全部 */
  status: StatusSearchValue
}

/**
 * 场景列表的空搜索条件
 *
 * @returns 不限条件的搜索值
 */
export function createSceneSearch(): SceneSearch {
  return { keyword: '', category: '', status: '' }
}

/**
 * 按搜索条件筛选场景；关键词匹配名称或编码，状态按叠加平台状态后的实际状态匹配
 *
 * @param rows 接口返回的全部场景
 * @param search 已应用的搜索条件
 * @returns 符合条件的场景
 */
export function filterScenes(rows: MessageSceneResult[], search: SceneSearch): MessageSceneResult[] {
  const keyword = search.keyword.trim().toLowerCase()

  return rows.filter(row =>
    (keyword === '' || row.name.toLowerCase().includes(keyword) || row.sceneCode.toLowerCase().includes(keyword))
    && (search.category === '' || row.category === search.category)
    && (search.status === '' || String(row.effectiveStatus) === search.status),
  )
}

/** 一个场景最多关联的模板数，与后端一致 */
export const SCENE_TEMPLATE_MAX = 50

/** 场景显示名称的最大字符数 */
export const SCENE_NAME_MAX = 100

/** 场景备注的最大字符数 */
export const SCENE_REMARK_MAX = 500

/** 场景编辑表单的字段结构，校验文案在 form/schema.ts 中补充 */
export const sceneFormSchema = z.object({
  name: z.string(),
  status: commonStatusField,
  channels: z.array(z.custom<MessageSceneChannelParams>()),
  receiverRules: z.array(z.custom<ReceiverRuleDraft>()),
  /** 关联的模板编码，为 null 表示租户沿用平台的关联；不含预置模板 */
  templateCodes: z.array(z.string()).nullable(),
  /** 默认模板编码，空串表示预置模板 */
  defaultTemplateCode: z.string(),
  remark: z.string(),
})

/** 场景编辑表单 */
export type SceneForm = z.infer<typeof sceneFormSchema>

/** 预览时模拟的业务数据，字段与预览接口一致；人员基准和外部联系人按编码填写 */
export const scenePreviewSampleSchema = z.object({
  /** 操作人 */
  operatorId: z.string().optional(),
  /** 各人员基准对应的用户 */
  related: z.record(z.string(), z.array(z.string())),
  /** 单据所属组织 */
  anchorOrgId: z.string().optional(),
  /** 单据所属部门 */
  anchorDeptId: z.string().optional(),
  /** 各外部联系人的地址 */
  contacts: z.record(z.string(), z.custom<MessageContactParams>()),
})

/** 预览时模拟的业务数据 */
export type ScenePreviewSample = z.infer<typeof scenePreviewSampleSchema>

/**
 * 读取的规则转为编辑态，外部地址只保留 id 和脱敏值
 *
 * @param rule 已保存的规则
 * @returns 编辑态规则
 */
function toRuleDraft(rule: MessageReceiverRuleResult): ReceiverRuleDraft {
  return {
    ...rule,
    ids: rule.ids
      ? [...rule.ids]
      : undefined,
    channels: rule.channels
      ? [...rule.channels]
      : undefined,
    addresses: rule.addresses?.map(item => ({ id: item.id, mask: item.mask })),
    invalidIds: rule.invalidIds
      ? [...rule.invalidIds]
      : undefined,
  }
}

/**
 * 详情返回前的空表单
 *
 * @returns 表单初始值
 */
export function emptySceneForm(): SceneForm {
  return {
    name: '',
    status: COMMON_STATUS.ENABLED,
    channels: [],
    receiverRules: [],
    templateCodes: [],
    defaultTemplateCode: '',
    remark: '',
  }
}

/**
 * 场景转为编辑表单
 *
 * @param scene 场景
 * @returns 表单初始值
 */
export function pickSceneForm(scene: MessageSceneResult): SceneForm {
  return {
    name: scene.name,
    status: scene.status,
    channels: scene.channels.map(item => ({ channel: item.channel, channelCode: item.channelCode })),
    receiverRules: scene.receiverRules.map(toRuleDraft),
    templateCodes: scene.templateInherited
      ? null
      : [...scene.templateCodes],
    defaultTemplateCode: scene.defaultTemplateCode ?? '',
    remark: scene.remark ?? '',
  }
}

/**
 * 新建的模板合并到编辑中的关联：沿用平台时后端已改为单独设置，取最新配置的关联
 *
 * @param templateCodes 编辑中的关联，为 null 表示沿用平台
 * @param code 新模板的编码
 * @param latest 新建后读取的场景配置
 * @returns 合并后的关联
 */
export function mergeCreatedTemplate(templateCodes: Nullable<string[]>, code: string, latest: MessageSceneResult): string[] {
  return templateCodes == null
    ? [...latest.templateCodes]
    : [
        ...templateCodes.filter(item => item !== code),
        code,
      ]
}

/**
 * 场景当前真正可用的渠道：场景已启用、渠道已开启且绑定的账号可用；与后端发送时的判断一致
 *
 * @param scene 场景在当前工作区的配置，未读取时为空
 * @returns 可以勾选的渠道，按固定顺序排列；场景停用时为空
 */
export function usableSceneChannels(scene: Nullable<MessageSceneResult>): MESSAGE_CHANNEL[] {
  if (!scene || scene.effectiveStatus !== COMMON_STATUS.ENABLED) {
    return []
  }
  return MESSAGE_CHANNELS.filter(channel => scene.channels.some(item => item.channel === channel && item.available))
}

/**
 * 按场景组装接收人规则的候选：人员基准、范围参照、外部联系人、扩展接收人和外部渠道
 *
 * @param scene 场景
 * @param channelLabel 渠道名称，取自渠道字典
 * @param availableChannels 外部地址可用的渠道，未传时取场景的可用渠道；手动发送只开放它支持的渠道
 * @returns 规则组件的候选
 */
export function toSceneRuleCandidates(scene: MessageSceneResult, channelLabel: (channel: MESSAGE_CHANNEL) => string, availableChannels?: MESSAGE_CHANNEL[]): ReceiverRuleCandidates {
  // 场景声明的人员基准，后端将操作人放在首位
  const bases = scene.relatedUsers.map(item => ({ label: item.name, value: item.code, hint: item.code }))

  const channels = DIRECT_ADDRESS_MESSAGE_CHANNELS.filter(channel => (availableChannels ?? scene.availableChannels).includes(channel))

  return {
    bases,
    rangeBases: [
      ...(scene.providesAnchorOrg || scene.providesAnchorDept
        ? [
            {
              label: t('page.system.messageScene.rule.document'),
              value: RECEIVER_RANGE_DOCUMENT,
            },
          ]
        : []),
      ...bases,
    ],
    contacts: scene.contacts.map(item => ({ label: item.name, value: item.code, hint: item.code })),
    providers: scene.providers.map(item => ({ label: item.name, value: item.code, hint: item.code })),
    externalChannels: channels.map(value => ({
      label: channelLabel(value),
      value,
    })),
  }
}

/**
 * 编辑态规则转为提交参数：已保存的地址只传 id，新地址只传明文，去掉只用于提示的字段
 *
 * @param rule 编辑态规则
 * @returns 提交的规则
 */
export function toRuleParams(rule: ReceiverRuleDraft): MessageReceiverRuleParams {
  const { invalidIds: _invalidIds, addresses, ...rest } = rule

  return {
    ...rest,
    addresses: addresses?.map(item => item.id
      ? { id: item.id }
      : {
          address: toOptionalText(item.address),
        }),
  }
}

/**
 * 表单转为保存参数
 *
 * @param sceneCode 场景编码
 * @param form 表单值
 * @param scene 读取时的场景配置
 * @returns 保存参数
 */
export function toUpdateParams(
  sceneCode: string,
  form: SceneForm,
  scene?: Pick<MessageSceneResult, 'id' | 'version'>,
): MessageSceneUpdateParams {
  return {
    sceneCode,
    name: form.name.trim(),
    status: form.status,
    channels: form.channels.map(item => ({
      channel: item.channel,
      channelCode: toOptionalText(item.channelCode),
    })),
    receiverRules: form.receiverRules.map(toRuleParams),
    templateCodes: form.templateCodes ?? undefined,
    defaultTemplateCode: form.templateCodes == null
      ? undefined
      : toOptionalText(form.defaultTemplateCode),
    remark: toOptionalText(form.remark),
    id: scene?.id,
    version: scene?.version,
  }
}
