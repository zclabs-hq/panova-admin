import type { CODE_DATE_SOURCE, CODE_OVERFLOW_POLICY, CODE_RESET_CYCLE, CODE_SEGMENT_TYPE, CommonStatus } from '@panova/framework/enums'
import type { PageParams } from '@panova/framework/service/types'

// 编码规则的接口类型，字段与后端一一对应

/** 编码规则的一段，各类型共用扁平字段，只有与 type 相关的有值 */
export interface CodeSegmentParams {
  /** 段类型 */
  type: CODE_SEGMENT_TYPE
  /** TEXT 段的文本 */
  value?: string
  /** DATE 段的日期格式，取自日期格式列表 */
  format?: string
  /** SEQUENCE 段的位数 */
  length?: number
  /** SEQUENCE 段的起始值 */
  start?: number
  /** SEQUENCE 段的步长 */
  step?: number
  /** SEQUENCE 段是否补零 */
  padding?: boolean
  /** VARIABLE、MAPPING 段的变量编码 */
  variable?: string
  /** VARIABLE 段的截取长度 */
  truncateLength?: number
  /** MAPPING 段的对照表，键为变量取值，值为输出文本 */
  mapping?: Record<string, string>
}

/** 规则可用的变量，内置变量加业务变量 */
export interface CodeVariableResult {
  /** 变量编码，规则内唯一 */
  code: string
  /** 变量名称，原文或 i18n 键 */
  name: string
  /** 按服务端语言翻译的名称 */
  displayName: string
  /** 是否内置变量 */
  builtIn: boolean
}

/** 平台规则声明的业务变量 */
export type CodeVariableParams = Pick<CodeVariableResult, 'code' | 'name'>

/** 编码规则，租户规则的名称、最大长度和业务变量沿用平台规则 */
export interface CodeRuleResult {
  /** 规则主键 */
  id: string
  /** 所属租户 ID，平台规则为空 */
  tenantId?: Nullable<string>
  /** 规则编码 */
  ruleCode: string
  /** 规则名称，原文或 i18n 键 */
  ruleName: string
  /** 按服务端语言翻译的规则名称 */
  displayName: string
  /** 段列表，按顺序拼成编号 */
  segments: CodeSegmentParams[]
  /** 重置周期 */
  resetCycle: CODE_RESET_CYCLE
  /** 独立计数维度（变量编码） */
  sequenceDimensions: string[]
  /** 日期来源 */
  dateSource: CODE_DATE_SOURCE
  /** 溢出策略 */
  overflowPolicy: CODE_OVERFLOW_POLICY
  /** 状态，0 停用，1 启用 */
  status: CommonStatus
  /** 编号最大长度 */
  maxLength: number
  /** 规则可用的变量 */
  variables: CodeVariableResult[]
  /** 预览编号，规则不可用时为空 */
  previewCode?: Nullable<string>
  /** 租户规则是否与平台规则不兼容 */
  incompatible: boolean
  /** 不兼容原因（已翻译），兼容时为空 */
  incompatibleMessage: Nullable<string>
  /** 租户规则继承的平台规则 ID，平台规则为空 */
  platformRuleId?: Nullable<string>
  /** 租户规则继承的平台规则版本号，平台规则为空 */
  platformRuleVersion?: Nullable<number>
  /** 版本号 */
  version: number
}

/** 规则配置，租户规则只能修改这部分 */
export type CodeRuleConfigParams = Pick<
  CodeRuleResult,
  'segments' | 'resetCycle' | 'sequenceDimensions' | 'dateSource' | 'overflowPolicy' | 'status'
>

/** 新建平台规则参数 */
export type CodeRuleCreateParams = Pick<CodeRuleResult, 'ruleCode' | 'ruleName' | 'maxLength'> & {
  /** 业务变量声明 */
  variables: CodeVariableParams[]
  /** 规则配置 */
  config: CodeRuleConfigParams
}

/** 修改平台规则参数 */
export type CodeRuleUpdateParams = Pick<CodeRuleResult, 'id'> & Omit<CodeRuleCreateParams, 'ruleCode'> & Pick<CodeRuleResult, 'version'>

/** 修改租户规则参数，含租户规则及所继承平台规则的 ID 与版本号 */
export type CodeTenantRuleUpdateParams = Pick<CodeRuleResult, 'id'> & {
  /** 新的规则配置 */
  config: CodeRuleConfigParams
} & Pick<CodeRuleResult, 'platformRuleId' | 'platformRuleVersion' | 'version'>

/** 从平台规则新增租户规则参数 */
export type CodeTenantRuleCreateParams = Pick<CodeRuleResult, 'ruleCode'> & {
  /** 租户规则配置，为空时原样复制平台规则 */
  config?: CodeRuleConfigParams
}

/** 预览请求，编辑租户规则时不传最大长度和业务变量 */
export type CodeRulePreviewParams = Pick<CodeRuleCreateParams, 'ruleCode' | 'config'>
  & Partial<Pick<CodeRuleCreateParams, 'maxLength' | 'variables'>>

/** 每个周期的容量 */
export type CodeCapacityResult = Pick<CodeRuleResult, 'resetCycle' | 'overflowPolicy'> & {
  /** 流水位数 */
  sequenceLength: number
  /** 位数内每个周期最多发出的编号数 */
  maxCount: number
}

/** 预览结果，规则不合法时返回错误文案而不报错 */
export interface CodeRulePreviewResult {
  /** 规则是否通过校验 */
  valid: boolean
  /** 校验失败原因（已翻译），通过时为空 */
  errorMessage: Nullable<string>
  /** 预览编号 */
  code?: Nullable<string>
  /** 生成预览编号失败的原因 */
  message?: Nullable<string>
  /** 周期容量 */
  capacity?: Nullable<CodeCapacityResult>
}

/** 日期段可选的格式 */
export interface CodeDateFormatResult {
  /** 格式标识，作为日期段的 format 提交 */
  code: string
  /** 输出示例 */
  example: string
  /** 是否只能用于按周重置的规则 */
  weekOnly: boolean
  /** 是否包含日历年 */
  coversYear: boolean
}

/** 要设置的计数键及流水值 */
export type CodeSequenceSetItemParams = Pick<CodeSequenceResult, 'periodValue' | 'dimensions' | 'currentValue'>

/** 批量设置当前流水值参数 */
export type CodeSequenceSetParams = Pick<CodeRuleResult, 'ruleCode'> & {
  /** 计数键列表 */
  items: CodeSequenceSetItemParams[]
}

/** 计数键及其当前流水值 */
export interface CodeSequenceResult {
  /** 周期值，不重置时为空字符串 */
  periodValue: string
  /** 各维度值，键为变量编码 */
  dimensions: Record<string, string>
  /** 当前流水值，只能调大 */
  currentValue: number
  /** 下一个编号，计数键与当前规则不匹配时为空 */
  nextCode?: Nullable<string>
  /** 最近一次取号或设置的时间 */
  updatedAt?: Nullable<string>
}

/** 已发编号分页查询参数 */
export type CodeIssuedPageParams = Pick<CodeRuleResult, 'ruleCode'>
  & Partial<Pick<CodeIssuedResult, 'codeValue'>>
  & PageParams

/** 一个已发出的编号 */
export interface CodeIssuedResult {
  /** 编号 */
  codeValue: string
  /** 发出时间 */
  issuedAt: string
}
