import type { JobTaskResult } from '#/service/api'
import { getKeys } from '@panova/utils/object'
import { isOneOf } from '@panova/utils/value'
import { pick } from 'es-toolkit'
import { z } from 'zod'
import { JOB_BLOCK_STRATEGY, JOB_GLUE_TYPE, JOB_MISFIRE_STRATEGY, JOB_ROUTE_STRATEGY, JOB_SCHEDULE_TYPE } from '#/enums'

/** 固定间隔只在界面换算单位，接口仍提交原生整数秒 */
export type JobIntervalUnit = 'SECOND' | 'MINUTE' | 'HOUR'

/** 单位对应的秒数 */
const JOB_INTERVAL_SECONDS: Record<JobIntervalUnit, number> = { SECOND: 1, MINUTE: 60, HOUR: 3600 }

/**
 * 判断取值是否为固定间隔的单位，单位下拉回传的原始值先经过这里
 * @param value 下拉框回传的任意值
 */
export function isJobIntervalUnit(value: unknown): value is JobIntervalUnit {
  return isOneOf(getKeys(JOB_INTERVAL_SECONDS), value)
}

/** 原生管理层使用 Java 正整数秒 */
const MAX_FIXED_INTERVAL_SECONDS = 2147483647

/** 固定间隔的界面回显 */
export interface JobIntervalDraft {
  /** 用户可读的时长数值，空配置保持为空 */
  amount: string
  /** 不丢失精度的显示单位 */
  unit: JobIntervalUnit
}

/**
 * 固定间隔与后端正整数秒范围保持一致，不截断或修正无效输入
 * @param value 原生配置文本
 */
export function isJobIntervalValid(value: string): boolean {
  const seconds = Number(value)

  return /^\+?\d+$/.test(value) && Number.isInteger(seconds) && seconds >= 1 && seconds <= MAX_FIXED_INTERVAL_SECONDS
}

/**
 * 已有配置按可整除的最大单位回显，90 秒等值不自动变成小数分钟
 * @param value 接口返回的秒数文本
 */
export function parseJobInterval(value: string): JobIntervalDraft {
  if (!value)
    return { amount: '', unit: 'MINUTE' }
  if (!isJobIntervalValid(value))
    return { amount: value, unit: 'SECOND' }

  const seconds = Number(value)

  const unit: JobIntervalUnit = seconds % JOB_INTERVAL_SECONDS.HOUR === 0
    ? 'HOUR'
    : seconds % JOB_INTERVAL_SECONDS.MINUTE === 0
      ? 'MINUTE'
      : 'SECOND'

  return {
    amount: String(seconds / JOB_INTERVAL_SECONDS[unit]),
    unit,
  }
}

/**
 * 将界面数值和单位换算成原生秒数，不自动取整
 * @param amount 用户输入的时长
 * @param unit 用户选择的单位
 */
export function toJobIntervalSeconds(amount: string, unit: JobIntervalUnit): string {
  if (!amount.trim())
    return ''
  return String(Number(amount) * JOB_INTERVAL_SECONDS[unit])
}

/** 任务配置表单的字段结构，校验文案在 form/schema.ts 中补充 */
export const jobTaskFormSchema = z.object({
  jobGroup: z.number(),
  name: z.string(),
  author: z.string(),
  alarmEmail: z.string(),
  scheduleType: z.enum(JOB_SCHEDULE_TYPE),
  scheduleConf: z.string(),
  misfireStrategy: z.enum(JOB_MISFIRE_STRATEGY),
  executorRouteStrategy: z.enum(JOB_ROUTE_STRATEGY),
  executorHandler: z.string(),
  executorParam: z.string(),
  executorBlockStrategy: z.enum(JOB_BLOCK_STRATEGY),
  executorTimeout: z.number(),
  executorFailRetryCount: z.number(),
  glueType: z.enum(JOB_GLUE_TYPE),
  glueSource: z.string(),
  glueRemark: z.string(),
  childJobId: z.string(),
})

/** 任务配置表单值，结构与提交参数一致 */
export type JobTaskFormValues = z.infer<typeof jobTaskFormSchema>

/** 新建任务时保留原生默认值，运行模式固定为 BEAN */
export function createJobForm(): JobTaskFormValues {
  return {
    jobGroup: 0,
    name: '',
    author: '',
    alarmEmail: '',
    scheduleType: JOB_SCHEDULE_TYPE.CRON,
    scheduleConf: '',
    misfireStrategy: JOB_MISFIRE_STRATEGY.DO_NOTHING,
    executorRouteStrategy: JOB_ROUTE_STRATEGY.FIRST,
    executorHandler: '',
    executorParam: '',
    executorBlockStrategy: JOB_BLOCK_STRATEGY.SERIAL_EXECUTION,
    executorTimeout: 0,
    executorFailRetryCount: 0,
    glueType: JOB_GLUE_TYPE.BEAN,
    glueSource: '',
    glueRemark: '',
    childJobId: '',
  }
}

/** 编辑回显从任务行读取的字段；脚本源码不在任务结果里，沿用表单默认值 */
const JOB_FORM_ROW_KEYS = jobTaskFormSchema.omit({ glueSource: true }).keyof().options

/**
 * 编辑表单只取允许更新的配置字段
 * @param row 当前任务
 */
export function pickJobForm(row: JobTaskResult): JobTaskFormValues {
  return {
    ...createJobForm(),
    ...pick(row, JOB_FORM_ROW_KEYS),
  }
}
