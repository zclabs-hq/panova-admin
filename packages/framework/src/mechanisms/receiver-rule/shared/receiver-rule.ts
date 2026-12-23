import type { MessageExternalAddressParams, MessageExternalAddressResult, MessageReceiverRuleResult, UserContextLeaderCandidate } from '@panova/framework/service/api'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { NamedTreePath } from '@panova/utils/tree'
import { MESSAGE_CHANNEL, RECEIVER_RULE_MODE, RECEIVER_RULE_TYPE } from '@panova/framework/enums'
import { flattenNamedTreePaths, flattenTree } from '@panova/utils/tree'

// 接收人规则的编辑态、参数检查和下拉候选，消息中心与审批共用，纯函数

/** 固定外部地址的编辑态：已保存的只有 id 和脱敏值，新增的只有明文 */
export type ExternalAddressDraft = Partial<MessageExternalAddressResult> & MessageExternalAddressParams

/** 接收人规则的编辑态，读取时已失效的引用只用于提示 */
export type ReceiverRuleDraft = Omit<MessageReceiverRuleResult, 'addresses'> & {
  addresses?: ExternalAddressDraft[]
}

/** 调用方提供的候选：人员基准、范围参照、外部联系人、扩展接收人和外部渠道 */
export interface ReceiverRuleCandidates {
  /** 人员基准，第一项作为新规则的默认值 */
  bases: SelectOption<string>[]
  /** 角色、岗位限定范围时的参照，单据所属在前 */
  rangeBases: SelectOption<string>[]
  /** 外部联系人，为空时不提供外部联系人规则 */
  contacts: SelectOption<string>[]
  /** 扩展接收人，为空时不提供扩展接收人规则 */
  providers: SelectOption<string>[]
  /** 能使用外部地址的渠道，为空时不提供外部联系人和固定外部地址规则 */
  externalChannels: SelectOption<MESSAGE_CHANNEL>[]
}

/** 规则行的下拉候选：工作区数据加上调用方提供的候选 */
export interface ReceiverRuleLookups extends ReceiverRuleCandidates {
  /** 工作区成员 */
  users: SelectOption<string>[]
  /** 角色 */
  roles: SelectOption<string>[]
  /** 岗位 */
  positions: SelectOption<string>[]
  /** 部门，名称带上级路径 */
  deptOptions: SelectOption<string>[]
  /** 组织，名称带上级路径 */
  orgOptions: SelectOption<string>[]
}

/** 基准编码的候选来源 */
export type RuleBaseSource = keyof Pick<ReceiverRuleLookups, 'bases' | 'contacts' | 'providers'>

/** 各候选来源对应的字段名文案键，位于 page.receiverRule 下 */
export const RULE_BASE_LABEL_KEYS: Readonly<Record<RuleBaseSource, string>> = Object.freeze({ bases: 'base', contacts: 'contact', providers: 'provider' })

/** 需要选择对象 ID 的规则类型 */
export const ID_RULE_TYPES: readonly RECEIVER_RULE_TYPE[] = Object.freeze([
  RECEIVER_RULE_TYPE.USER,
  RECEIVER_RULE_TYPE.ROLE,
  RECEIVER_RULE_TYPE.POSITION,
  RECEIVER_RULE_TYPE.DEPT,
  RECEIVER_RULE_TYPE.ORG,
])

/** 以人员基准为起点的规则类型 */
const BASE_RULE_TYPES: readonly RECEIVER_RULE_TYPE[] = Object.freeze([
  RECEIVER_RULE_TYPE.RELATED,
  RECEIVER_RULE_TYPE.DEPT_LEADER,
  RECEIVER_RULE_TYPE.DIRECT_LEADER,
])

/** 要填写基准编码的规则类型：人员基准、外部联系人和扩展接收人 */
export const BASE_FIELD_RULE_TYPES: readonly RECEIVER_RULE_TYPE[] = Object.freeze([...BASE_RULE_TYPES, RECEIVER_RULE_TYPE.CONTACT, RECEIVER_RULE_TYPE.CUSTOM])

/** 可以包含下级的规则类型 */
export const CHILD_RULE_TYPES: readonly RECEIVER_RULE_TYPE[] = Object.freeze([RECEIVER_RULE_TYPE.DEPT, RECEIVER_RULE_TYPE.ORG])

/** 可以向上找多级的规则类型 */
export const LEVEL_RULE_TYPES: readonly RECEIVER_RULE_TYPE[] = Object.freeze([RECEIVER_RULE_TYPE.DEPT_LEADER, RECEIVER_RULE_TYPE.DIRECT_LEADER])

/** 一条规则最多填写的外部地址数，与后端一致 */
export const RULE_ADDRESS_MAX = 20

/** 负责人和直属上级最多向上找的级数，与后端一致 */
export const RULE_LEVEL_MAX = 5

/** 规则缺少的参数，调用方按编码取各自的提示文案 */
export type RuleIssue = 'idsEmpty' | 'baseEmpty' | 'contactEmpty' | 'providerEmpty' | 'channelsEmpty' | 'addressesEmpty' | 'levelInvalid'

/**
 * 检查规则参数是否填写完整，校验规则与后端保存时一致；引用是否有效仍由后端判断
 *
 * @param rule 编辑态规则
 * @returns 第一个缺少的参数，填写完整时为 null
 */
export function findRuleIssue(rule: ReceiverRuleDraft): Nullable<RuleIssue> {
  if (ID_RULE_TYPES.includes(rule.type) && (rule.ids ?? []).length === 0)
    return 'idsEmpty'
  if (BASE_RULE_TYPES.includes(rule.type) && !rule.base)
    return 'baseEmpty'
  if (rule.type === RECEIVER_RULE_TYPE.CONTACT && !rule.base)
    return 'contactEmpty'
  if (rule.type === RECEIVER_RULE_TYPE.CUSTOM && !rule.base)
    return 'providerEmpty'
  if (rule.type === RECEIVER_RULE_TYPE.CONTACT && (rule.channels ?? []).length === 0)
    return 'channelsEmpty'
  if (rule.type === RECEIVER_RULE_TYPE.EXTERNAL && (rule.addresses ?? []).length === 0)
    return 'addressesEmpty'
  if (LEVEL_RULE_TYPES.includes(rule.type) && (rule.level == null || rule.level < 1 || rule.level > RULE_LEVEL_MAX))
    return 'levelInvalid'
  return null
}

/**
 * 新建一条规则，只带该类型需要的默认参数
 *
 * @param type 规则类型
 * @param base 默认的人员基准或联系人编码
 * @returns 编辑态规则
 */
export function createReceiverRule(type: RECEIVER_RULE_TYPE, base?: string): ReceiverRuleDraft {
  const rule: ReceiverRuleDraft = { mode: RECEIVER_RULE_MODE.INCLUDE, type }

  if (ID_RULE_TYPES.includes(type))
    rule.ids = []
  if (CHILD_RULE_TYPES.includes(type))
    rule.includeChild = false
  if (BASE_FIELD_RULE_TYPES.includes(type))
    rule.base = base
  if (LEVEL_RULE_TYPES.includes(type))
    rule.level = 1
  if (type === RECEIVER_RULE_TYPE.CONTACT)
    rule.channels = [MESSAGE_CHANNEL.EMAIL]
  if (type === RECEIVER_RULE_TYPE.EXTERNAL) {
    rule.channel = MESSAGE_CHANNEL.EMAIL
    rule.addresses = []
  }
  return rule
}

/**
 * 规则类型的基准候选来源：外部联系人选联系人，扩展接收人选提供方，其余选人员基准
 *
 * @param type 规则类型
 * @returns 候选来源
 */
export function baseSourceOf(type: RECEIVER_RULE_TYPE): RuleBaseSource {
  if (type === RECEIVER_RULE_TYPE.CONTACT)
    return 'contacts'
  if (type === RECEIVER_RULE_TYPE.CUSTOM)
    return 'providers'
  return 'bases'
}

/**
 * 补上已失效引用的下拉项，避免已保存的 ID 显示为空白
 *
 * @param options 有效候选
 * @param ids 规则中已选的 ID
 * @param label 失效项的文案
 * @returns 合并后的候选
 */
export function withMissingOptions(options: SelectOption<string>[], ids: string[] | undefined, label: (id: string) => string): SelectOption<string>[] {
  const known = new Set(options.map(item => item.value))

  const missing = (ids ?? []).filter(id => !known.has(id))

  return missing.length === 0
    ? options
    : [
        ...options,
        ...missing.map(id => ({
          label: label(id),
          value: id,
          disabled: true,
        })),
      ]
}

/** 树节点的最少字段 */
interface TreeNode {
  id: string
  name: string
  /** 部门所属组织，用于区分不同组织下的同名部门 */
  orgId?: string
  children?: TreeNode[]
}

/**
 * 展开部门树，根部门前加所属组织名称；不同组织常有同名部门，只看部门路径无法区分
 *
 * @param deptTree 部门树
 * @param orgTree 组织树
 * @returns 展开后的部门
 */
export function flattenDeptTreeWithOrg(deptTree: TreeNode[] | undefined, orgTree: TreeNode[] | undefined): NamedTreePath[] {
  const orgNames = new Map(flattenTree(orgTree ?? [], (org): [string, string] => [org.id, org.name]))

  return (deptTree ?? []).flatMap((root) => {
    const orgName = root.orgId
      ? orgNames.get(root.orgId)
      : undefined

    return flattenNamedTreePaths([root], orgName ?? '')
  })
}

/**
 * 成员转为下拉选项，按名称和账号搜索
 *
 * @param member 成员候选
 * @returns 下拉选项
 */
export function toMemberOption(member: UserContextLeaderCandidate): SelectOption<string> {
  return {
    label: member.name,
    value: member.id,
    hint: member.account,
    searchText: `${member.name} ${member.account}`,
  }
}
