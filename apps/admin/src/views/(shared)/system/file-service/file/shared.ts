import type { FileOverviewResult, SystemFileResult } from '@panova/framework/service/api'
import { FILE_TYPE } from '@panova/framework/enums'

/** 文件分类的展示顺序 */
export const FILE_TYPES: readonly FILE_TYPE[] = Object.freeze(Object.values(FILE_TYPE))

/**
 * 合计多组统计的文件数和字节数
 * @param groups 按文件分类和存储分组的统计
 */
export function summarizeFileUsage(groups: FileOverviewResult[]) {
  return groups.reduce((total, group) => ({
    count: total.count + group.count,
    sizeBytes: total.sizeBytes + group.sizeBytes,
  }), { count: 0, sizeBytes: 0 })
}

/**
 * 生成文件来源编码，与后端 FileBusinessType.code() 一致；没有业务模块时视为独立文件
 * @param file 文件
 * @returns `模块:类型`、`模块` 或空字符串
 */
export function fileSourceCode(file: SystemFileResult): string {
  if (!file.businessModule)
    return ''

  return file.businessType
    ? `${file.businessModule}:${file.businessType}`
    : file.businessModule
}

/** 分享时长单位 */
export interface ShareDurationUnit {
  /** 单位标识，同时用作文案键 */
  key: 'day' | 'hour' | 'minute'
  /** 一个单位对应的秒数 */
  seconds: number
}

/** 分享时长单位对应的秒数，从大到小排列 */
export const SHARE_DURATION_UNITS: readonly ShareDurationUnit[] = Object.freeze([
  { key: 'day', seconds: 86_400 },
  { key: 'hour', seconds: 3600 },
  { key: 'minute', seconds: 60 },
])

/** 常用分享时长（秒），超过当前存储上限的不显示 */
export const SHARE_DURATION_PRESETS = [600, 3600, 86_400, 604_800, 2_592_000]

/**
 * 优先使用能整除时长的最大单位；无法整除时使用分钟
 * @param seconds 时长秒数
 */
export function shareDurationUnitOf(seconds: number): ShareDurationUnit {
  return SHARE_DURATION_UNITS.find(unit => seconds > 0 && seconds % unit.seconds === 0) ?? SHARE_DURATION_UNITS[2]
}

/**
 * 把分享时长显示为「7 天」「1 小时」这类文案，使用能整除的最大单位
 * @param plural 翻译函数，将数量填入 `{n}`，并据此选择英文单数或复数形式
 * @param seconds 时长秒数
 */
export function formatShareDuration(plural: (key: string, count: number) => string, seconds: number): string {
  const unit = shareDurationUnitOf(seconds)

  const count = Math.floor(seconds / unit.seconds)

  return plural(`file.durationUnits.${unit.key}`, count)
}
