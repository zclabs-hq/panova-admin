import type { RecycleBinStatus } from '@panova/framework/enums'
import type {
  RecycleBinPageParams,
  RecycleBinResult,
  RecycleBinSearchParams,
  RecycleBinStatusSearchValue,
} from '@panova/framework/service/api'
import type { PageParams } from '@panova/framework/service/types'
import { isRecycleBinRecyclable, RECYCLE_BIN_STATUS } from '@panova/framework/enums'
import { joinDisplayParts } from '@panova/utils/display'
import { isObject } from '@panova/utils/object'
import { isEnumValue, isPresent, toOptionalText } from '@panova/utils/value'

/** 回收站摘要中的单条键值对展示项 */
export interface RecycleBinSummaryEntry {
  /** 摘要字段键 */
  key: string
  /** 格式化后的只读文本值 */
  value: string
}

/**
 * 把状态筛选控件回传的值收窄为回收站状态筛选值
 *
 * @param value 选择器回传的原始值
 * @returns 合法状态字符串或空字符串（不限）
 */
export function toRecycleBinStatusSearchValue(value: unknown): RecycleBinStatusSearchValue {
  const text = String(value ?? '').trim()

  const numeric = Number(text)

  // 空串转数字为 0 会误判为可恢复，先显式排除
  return text !== '' && isEnumValue(RECYCLE_BIN_STATUS, numeric)
    ? `${numeric}`
    : ''
}

/**
 * 把列表分页与表单搜索参数转换为后端分页请求参数
 *
 * @param params 表格分页与表单搜索参数
 * @returns 后端回收站分页查询入参
 */
export function toRecycleBinPageParams(
  params: PageParams & RecycleBinSearchParams,
): RecycleBinPageParams {
  const statusText = params.status

  const parsedStatus = statusText !== ''
    ? Number(statusText)
    : undefined

  const status: RecycleBinStatus | undefined = parsedStatus !== undefined && isEnumValue(RECYCLE_BIN_STATUS, parsedStatus)
    ? parsedStatus
    : undefined

  return {
    pageNo: params.pageNo,
    pageSize: params.pageSize,
    bizType: toOptionalText(params.bizType),
    keyword: toOptionalText(params.keyword),
    status,
  }
}

/**
 * 把回收站摘要对象展开为有序的键值对列表，供快照抽屉展示
 *
 * @param summary 删除时留存的只读摘要对象
 * @returns 格式化后的键值对列表
 */
export function formatRecycleBinSummaryEntries(
  summary: Nullable<Record<string, unknown>>,
): RecycleBinSummaryEntry[] {
  if (!isObject(summary)) {
    return []
  }
  return Object.entries(summary)
    .filter(([, val]) => isPresent(val))
    .map(([key, val]) => ({
      key,
      value: formatSummaryValue(val),
    }))
}

/**
 * 生成列表单元格展示用的摘要单行预览，最多拼接前三项
 *
 * @param summary 删除时留存的只读摘要对象
 * @returns 单行摘要文本，无摘要时返回空串
 */
export function formatRecycleBinSummaryPreview(
  summary: Nullable<Record<string, unknown>>,
): string {
  const entries = formatRecycleBinSummaryEntries(summary)

  return joinDisplayParts(entries.slice(0, 3).map(entry => `${entry.key}: ${entry.value}`))
}

/**
 * 组装确认弹窗中展示的记录目标描述
 *
 * @param row 回收站行记录
 * @returns 编号或标题组成的目标描述
 */
export function formatRecycleBinTarget(row: RecycleBinResult): string {
  const bizNo = row.bizNo?.trim()

  const bizTitle = row.bizTitle?.trim()

  if (bizNo && bizTitle && bizNo !== bizTitle) {
    return `${bizTitle} (${bizNo})`
  }
  return bizTitle || bizNo || `#${row.bizId}`
}

/**
 * 格式化单个摘要字段值，避免对象显示为 [object Object]
 *
 * @param val 原始摘要字段值
 * @returns 可读字符串
 */
function formatSummaryValue(val: unknown): string {
  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
    return String(val)
  }
  try {
    return JSON.stringify(val)
  }
  catch {
    return String(val)
  }
}

/**
 * 判断记录能否恢复或彻底删除：仍处于可恢复状态，且对应业务模块已装配
 *
 * @param row 回收站记录
 * @returns 两个条件都满足时为 true
 */
export function canOperateRecycleBin(row: RecycleBinResult): boolean {
  return isRecycleBinRecyclable(row.status) && row.handlerAvailable
}
