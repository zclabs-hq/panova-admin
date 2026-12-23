import type { UseDictReturn } from '@panova/framework/composables/useDict'
import type { OperationType } from '@panova/framework/enums'
import type { I18nFn } from '@panova/framework/locales'
import type { OperationAttachmentFile, OperationHistoryResult } from '@panova/framework/service/api'
import { isAttachmentOperation, LOG_SOURCE, OPERATION_TYPE } from '@panova/framework/enums'
import { toDisplayText } from '@panova/utils/display'
import { isObject } from '@panova/utils/object'
import { groupBy } from 'es-toolkit'

// 操作记录的纯转换：筛选分组、系统字段过滤、描述与摘要、附件清单、直接修改判断、按日期分组和文本新增段

/** 抽屉和日志页的类型筛选 */
export type OperationLogFilter = 'all' | 'change' | 'attachment'

/** 筛选的展示顺序 */
export const OPERATION_LOG_FILTERS: readonly OperationLogFilter[] = Object.freeze(['all', 'change', 'attachment'])

/** 各筛选对应的操作类型；全部时不传类型 */
const FILTER_TYPES: Readonly<Record<OperationLogFilter, OperationType[]>> = Object.freeze({
  all: [],
  change: [OPERATION_TYPE.UPDATE],
  attachment: [OPERATION_TYPE.FILE_UPLOAD, OPERATION_TYPE.FILE_REMOVE],
})

/** 由系统按当前租户写入的字段，不是用户填写或修改的内容；新增、修改和删除时都不显示，也不计入项数 */
const SYSTEM_FIELDS: ReadonlySet<string> = new Set(['tenantId'])

/** 抽屉和悬浮卡中修改项、附件默认显示的条数，超出部分收成 +N */
export const OPERATION_LOG_COLLAPSE_LIMIT = 2

/** 悬浮卡和抽屉顶部的时间精确到分钟 */
export const OPERATION_LOG_MINUTE_FORMAT = 'YYYY-MM-DD HH:mm'

/** 按日期分组后的一组操作 */
export interface OperationDateGroup {
  /** 当前时区的日期，YYYY-MM-DD */
  date: string
  /** 当天的操作，保持接口返回的倒序 */
  items: OperationHistoryResult[]
}

/** 文本只发生插入时拆出的三段：未变的前缀、新增部分、未变的后缀 */
export interface TextInsertion {
  /** 未变的前缀 */
  prefix: string
  /** 新增的部分 */
  inserted: string
  /** 未变的后缀 */
  suffix: string
}

/**
 * 筛选对应的操作类型
 *
 * @param filter 当前筛选
 * @returns 操作类型；全部时为空数组
 */
export function operationTypesOf(filter: OperationLogFilter): OperationType[] {
  return [...FILTER_TYPES[filter]]
}

/**
 * 去掉系统写入的字段；抽屉、悬浮卡和完整日志页读到操作记录后先经过这里，各处的显示和计数都不含这些字段
 *
 * @param item 接口返回的操作记录
 * @returns 去掉系统字段后的操作记录；没有系统字段时原样返回
 */
export function withoutSystemFields(item: OperationHistoryResult): OperationHistoryResult {
  return item.changes.some(change => SYSTEM_FIELDS.has(change.field))
    ? {
        ...item,
        changes: item.changes.filter(change => !SYSTEM_FIELDS.has(change.field)),
      }
    : item
}

/**
 * 是否为未经系统的直接修改
 *
 * @param item 操作记录
 * @returns 来源为 DATABASE 时为 true
 */
export function isDirectChange(item: Pick<OperationHistoryResult, 'source'>): boolean {
  return item.source === LOG_SOURCE.DATABASE
}

/**
 * 操作标题：显示后端记录的操作内容；直接修改数据库的记录没有内容，改用类型文案
 *
 * @param item 操作记录
 * @param operationTypeDict 操作类型字典
 * @returns 标题
 */
function operationTitleOf(item: Pick<OperationHistoryResult, 'operationType' | 'content'>, operationTypeDict: Pick<UseDictReturn, 'label'>): string {
  return item.content
    ? item.content
    : operationTypeDict.label(item.operationType)
}

/** 一条操作的描述：操作人加动作，如“王敏”“修改销售订单”；代入时操作人后标出被代入的成员 */
export interface OperationSentence {
  /** 操作人；直接修改写“数据” */
  actor: string
  /** 代入时跟在操作人后的说明，如“（代入「张三」）”；未代入时为空串 */
  impersonation: string
  /** 做了什么 */
  action: string
}

/**
 * 一条操作的描述，时间线、悬浮卡和完整日志页共用
 *
 * @param item 操作记录
 * @param t 翻译函数
 * @param operationTypeDict 操作类型字典，记录没有操作内容时取类型名称作动作
 * @returns 操作人和动作
 */
export function operationSentenceOf(item: Pick<OperationHistoryResult, 'operationType' | 'content' | 'source' | 'actorName' | 'effectiveUserName'>, t: I18nFn, operationTypeDict: Pick<UseDictReturn, 'label'>): OperationSentence {
  return {
    actor: isDirectChange(item)
      ? t('page.operationLog.directActor')
      : toDisplayText(item.actorName),
    impersonation: item.effectiveUserName
      ? t('page.operationLog.impersonating', { name: item.effectiveUserName })
      : '',
    action: operationTitleOf(item, operationTypeDict),
  }
}

/**
 * 一条操作的摘要，悬浮卡和完整日志页的列表用：修改写字段名，附件写文件名，创建写填写项数，超出条数时补“+N”
 *
 * @param item 操作记录
 * @param labelOf 字段名称的转换方法
 * @param t 翻译函数
 * @returns 摘要；没有可写的内容时为空串
 */
export function operationSummaryOf(item: Pick<OperationHistoryResult, 'operationType' | 'changes' | 'extra'>, labelOf: (field: string) => string, t: I18nFn): string {
  if (item.operationType === OPERATION_TYPE.CREATE) {
    return item.changes.length
      ? t('page.operationLog.filledFields', { count: item.changes.length })
      : ''
  }

  const attachment = isAttachmentOperation(item.operationType)

  const names = attachment
    ? attachmentFilesOf(item).map(file => file.name)
    : item.changes.map(change => labelOf(change.field))

  const hidden = names.length - OPERATION_LOG_COLLAPSE_LIMIT

  const shown = names.slice(0, OPERATION_LOG_COLLAPSE_LIMIT).join(t('common.listSeparator'))

  if (hidden <= 0)
    return shown
  return `${shown} ${attachment
    ? t('page.operationLog.moreFiles', { count: hidden })
    : t('page.operationLog.moreFields', { count: hidden })}`
}

/**
 * 读取附件类操作记录的文件清单，结构不符的项跳过
 *
 * @param item 操作记录
 * @returns 文件清单；没有时为空数组
 */
export function attachmentFilesOf(item: Pick<OperationHistoryResult, 'extra'>): OperationAttachmentFile[] {
  const files = item.extra?.files

  if (!Array.isArray(files))
    return []
  return files.flatMap((file: unknown) => isObject(file) && typeof file.name === 'string'
    ? [
        {
          id: String(file.id ?? ''),
          name: file.name,
        },
      ]
    : [])
}

/**
 * 按日期分组，组内和组间都保持接口返回的顺序
 *
 * @param items 操作记录
 * @param dateOf 取当前时区日期的方法
 * @returns 日期分组
 */
export function groupOperationsByDate(items: OperationHistoryResult[], dateOf: (value: string) => string): OperationDateGroup[] {
  // 日期键不是数字，对象按插入顺序保留分组
  return Object.entries(groupBy(items, item => dateOf(item.occurredAt)))
    .map(([date, group]) => ({ date, items: group }))
}

/**
 * 找出只发生插入的文本修改，用于标出新增部分；有删除或替换时返回 null
 *
 * @param before 修改前的文本
 * @param after 修改后的文本
 * @returns 前缀、新增部分和后缀
 */
export function findTextInsertion(before: string, after: string): Nullable<TextInsertion> {
  if (after.length <= before.length)
    return null

  // 公共前缀长度
  let start = 0

  while (start < before.length && before[start] === after[start])
    start++

  // 公共后缀长度，不与前缀重叠
  let end = 0

  while (end < before.length - start && before[before.length - 1 - end] === after[after.length - 1 - end])
    end++

  // 前后缀合起来覆盖整个旧文本，说明旧文本只被插入了内容
  if (start + end < before.length)
    return null
  return {
    prefix: after.slice(0, start),
    inserted: after.slice(start, after.length - end),
    suffix: after.slice(after.length - end),
  }
}

/**
 * 操作记录关联的导入、导出任务，导入写入和批量导出存档时记在 `extra.taskId`
 *
 * @param item 操作记录
 * @returns 任务 ID；没有时为 null
 */
export function taskIdOf(item: Pick<OperationHistoryResult, 'extra'>): Nullable<string> {
  // extra 中的任务 ID，后端可能写成数字
  const taskId = item.extra?.taskId

  return typeof taskId === 'string' || typeof taskId === 'number'
    ? String(taskId)
    : null
}
