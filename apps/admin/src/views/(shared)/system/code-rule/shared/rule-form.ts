import type { CodeRuleConfigParams, CodeRuleResult, CodeSegmentParams, CodeVariableParams } from '@panova/framework/service/api'
import { CODE_DATE_SOURCE, CODE_OVERFLOW_POLICY, CODE_RESET_CYCLE, CODE_SEGMENT_TYPE, COMMON_STATUS } from '@panova/framework/enums'
import { cloneDeep } from 'es-toolkit'
import { z } from 'zod'

/** 日期段的默认格式 */
export const DEFAULT_DATE_FORMAT = 'yyyyMMdd'

/** 编码规则表单的字段结构，校验文案在 form/schema.ts 中补充 */
export const codeRuleFormSchema = z.object({
  ruleCode: z.string(),
  ruleName: z.string(),
  maxLength: z.number(),
  variables: z.array(z.custom<CodeVariableParams>()),
  config: z.custom<CodeRuleConfigParams>(),
})

/** 编码规则表单值，结构与新建参数一致 */
export type CodeRuleFormValues = z.infer<typeof codeRuleFormSchema>

/**
 * 按类型创建带默认值的段
 *
 * @param type 段类型
 * @param variable 变量段、映射段默认引用的变量编码
 * @param format 日期段默认格式
 * @returns 新的段
 */
export function createSegment(type: CODE_SEGMENT_TYPE, variable = '', format = DEFAULT_DATE_FORMAT): CodeSegmentParams {
  switch (type) {
    case CODE_SEGMENT_TYPE.TEXT:
      return { type, value: '' }
    case CODE_SEGMENT_TYPE.DATE:
      return { type, format }
    case CODE_SEGMENT_TYPE.SEQUENCE:
      return {
        type,
        length: 4,
        start: 1,
        step: 1,
        padding: true,
      }
    case CODE_SEGMENT_TYPE.VARIABLE:
      return { type, variable }
    case CODE_SEGMENT_TYPE.MAPPING:
      return { type, variable, mapping: {} }
  }
}

/** 新建平台规则的初始表单，日期加四位流水，按日重置 */
export function createDefaultRuleForm(): CodeRuleFormValues {
  return {
    ruleCode: '',
    ruleName: '',
    maxLength: 32,
    variables: [],
    config: {
      segments: [
        createSegment(CODE_SEGMENT_TYPE.DATE),
        createSegment(CODE_SEGMENT_TYPE.SEQUENCE),
      ],
      resetCycle: CODE_RESET_CYCLE.DAY,
      sequenceDimensions: [],
      dateSource: CODE_DATE_SOURCE.CURRENT_DATE,
      overflowPolicy: CODE_OVERFLOW_POLICY.EXPAND,
      status: COMMON_STATUS.ENABLED,
    },
  }
}

/**
 * 已有规则转表单值，只带业务变量，名称保留原始存储值
 *
 * @param rule 接口返回的规则
 * @returns 与创建参数同形状的表单值
 */
export function pickRuleForm(rule: CodeRuleResult): CodeRuleFormValues {
  return {
    ruleCode: rule.ruleCode,
    ruleName: rule.ruleName,
    maxLength: rule.maxLength,
    variables: rule.variables.filter(variable => !variable.builtIn).map(variable => ({ code: variable.code, name: variable.name })),
    config: {
      segments: cloneDeep(rule.segments),
      resetCycle: rule.resetCycle,
      sequenceDimensions: [...rule.sequenceDimensions],
      dateSource: rule.dateSource,
      overflowPolicy: rule.overflowPolicy,
      status: rule.status,
    },
  }
}

/**
 * 判断重置周期或计数维度是否被修改，修改后新分组会重新计数
 *
 * @param rule 编辑前的规则
 * @param config 表单里的规则配置
 * @returns 计数键是否变化
 */
export function isCounterKeyChanged(rule: CodeRuleResult, config: CodeRuleConfigParams): boolean {
  return rule.resetCycle !== config.resetCycle
    || [...rule.sequenceDimensions].toSorted().join() !== [...config.sequenceDimensions].toSorted().join()
}
