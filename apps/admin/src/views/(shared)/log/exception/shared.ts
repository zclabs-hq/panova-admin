import { EMPTY_VALUE_PLACEHOLDER } from '@panova/utils/display'

/** 分组视图按指纹汇总，逐条视图展示具体异常记录 */
export type LogExceptionListMode = 'group' | 'time'

/**
 * 聚合列表的稳定行 ID：fingerprint + exceptionType + exceptionClass + module
 * 同一指纹仍可按指纹查看明细；这里只避免同指纹不同分组共用一个 TanStack/Vue key
 * @param row 待生成分组标识的异常摘要
 * @param row.fingerprint 服务端生成的异常指纹
 * @param row.exceptionType 异常类别，指纹缺失时参与分组
 * @param row.exceptionClass 异常类名，指纹缺失时参与分组
 * @param row.module 异常所属模块，指纹缺失时参与分组
 */
export function createExceptionGroupRowId(row: {
  fingerprint: Nullable<string>
  exceptionType: Nullable<string>
  exceptionClass: Nullable<string>
  module: Nullable<string>
}): string {
  return JSON.stringify([
    row.fingerprint ?? null,
    row.exceptionType ?? null,
    row.exceptionClass ?? null,
    row.module ?? null,
  ])
}

/**
 * 列表只显示指纹首尾，关联查询仍使用记录中的完整指纹
 * @param fingerprint 需要缩短显示的异常指纹
 */
export function shortenFingerprint(fingerprint: Nullable<string>): string {
  const text = fingerprint?.trim() ?? ''

  if (text.length <= 12) {
    return text || EMPTY_VALUE_PLACEHOLDER
  }
  return `${text.slice(0, 8)}…${text.slice(-4)}`
}
