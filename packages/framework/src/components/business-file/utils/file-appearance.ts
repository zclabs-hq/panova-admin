import type { Component } from 'vue'
import {
  File,
  FileArchive,
  FileCode,
  FileHeadphone,
  FileImage,
  FilePlay,
  FileSpreadsheet,
  FileText,
  FileType,
} from '@lucide/vue'
import { FILE_TYPE } from '@panova/framework/enums'
import { TONE_CLASS } from '@panova/ui/lib/tone'

/** 文件类型对应的图标与配色 */
export interface FileTypeAppearance {
  /** 类型图标 */
  icon: Component
  /** 图标底色与前景色，用于缩略图占位 */
  tone: string
  /** 只有前景色，用于不带底色的行内图标 */
  textClass: string
  /** 实色填充，用于占用比例条和图例圆点 */
  solidClass: string
}

/** 文件图标统一使用中性色，保留业务状态和统计图表的配色 */
const MUTED_TEXT_CLASS = 'text-muted-foreground'

/** 常见扩展名对应的 Lucide 图标，统一使用 muted-foreground */
const EXTENSION_ICON_MAP: Readonly<Record<string, Component>> = Object.freeze({
  'xlsx': FileSpreadsheet,
  'xls': FileSpreadsheet,
  'csv': FileSpreadsheet,
  'docx': FileText,
  'doc': FileText,
  'pdf': FileType,
  'html': FileCode,
  'htm': FileCode,
  'png': FileImage,
  'jpg': FileImage,
  'jpeg': FileImage,
  'gif': FileImage,
  'webp': FileImage,
  'bmp': FileImage,
  'svg': FileImage,
  'zip': FileArchive,
  'rar': FileArchive,
  '7z': FileArchive,
  'tar': FileArchive,
  'gz': FileArchive,
})

/** 缩略图和行内图标使用中性色，统计图表保留文件类型对应的颜色 */
const FILE_TYPE_APPEARANCE: Readonly<Record<string, FileTypeAppearance>> = Object.freeze({
  [FILE_TYPE.IMAGE]: {
    icon: FileImage,
    tone: TONE_CLASS.muted,
    textClass: MUTED_TEXT_CLASS,
    solidClass: 'bg-chart-1',
  },
  [FILE_TYPE.DOCUMENT]: {
    icon: FileText,
    tone: TONE_CLASS.muted,
    textClass: MUTED_TEXT_CLASS,
    solidClass: 'bg-chart-2',
  },
  [FILE_TYPE.VIDEO]: {
    icon: FilePlay,
    tone: TONE_CLASS.muted,
    textClass: MUTED_TEXT_CLASS,
    solidClass: 'bg-chart-3',
  },
  [FILE_TYPE.AUDIO]: {
    icon: FileHeadphone,
    tone: TONE_CLASS.muted,
    textClass: MUTED_TEXT_CLASS,
    solidClass: 'bg-chart-4',
  },
  [FILE_TYPE.ARCHIVE]: {
    icon: FileArchive,
    tone: TONE_CLASS.muted,
    textClass: MUTED_TEXT_CLASS,
    solidClass: 'bg-chart-5',
  },
  [FILE_TYPE.OTHER]: {
    icon: File,
    tone: TONE_CLASS.muted,
    textClass: MUTED_TEXT_CLASS,
    solidClass: 'bg-muted-foreground',
  },
})

/**
 * 提取小写文件扩展名，支持传入完整文件名或纯扩展名
 *
 * @param nameOrExtension 文件名或扩展名
 * @returns 不带点号的小写扩展名，无有效扩展名时为空字符串
 */
function extractExtension(nameOrExtension?: Nullable<string>): string {
  const trimmed = nameOrExtension?.trim().toLowerCase() ?? ''

  if (!trimmed) {
    return ''
  }

  const dotIndex = trimmed.lastIndexOf('.')

  if (dotIndex >= 0) {
    return trimmed.slice(dotIndex + 1)
  }
  return trimmed
}

/**
 * 按扩展名或文件名选择 Lucide 图标，无法识别时使用通用文件图标
 *
 * @param nameOrExtension 文件名或扩展名
 * @returns 对应的图标组件
 */
export function getFileExtensionIcon(nameOrExtension?: Nullable<string>): Component {
  const ext = extractExtension(nameOrExtension)

  return EXTENSION_ICON_MAP[ext] ?? File
}

/**
 * 读取文件类型的图标与配色，未知类型按其他处理
 *
 * @param fileType 后端返回的文件分类
 * @returns 图标与配色
 */
export function getFileTypeAppearance(fileType: string): FileTypeAppearance {
  return FILE_TYPE_APPEARANCE[fileType] ?? FILE_TYPE_APPEARANCE[FILE_TYPE.OTHER]!
}

/** 可传入文件名、扩展名，或包含文件名、扩展名和文件分类的对象 */
export type FileAppearanceTarget = string | {
  /** 文件扩展名 */
  extension?: Nullable<string>
  /** 原始文件名 */
  originalName?: Nullable<string>
  /** 文件名 */
  name?: Nullable<string>
  /** 后端文件分类 */
  fileType?: Nullable<string>
}

/**
 * 优先按扩展名选择图标，无法识别时使用后端返回的文件分类
 *
 * @param target 文件名、扩展名或文件描述对象
 * @returns 图标与配色
 */
export function getFileAppearance(target: FileAppearanceTarget): FileTypeAppearance {
  if (typeof target === 'string') {
    const ext = extractExtension(target)

    const matchedIcon = EXTENSION_ICON_MAP[ext]

    if (matchedIcon) {
      return {
        ...FILE_TYPE_APPEARANCE[FILE_TYPE.OTHER]!,
        icon: matchedIcon,
      }
    }
    return getFileTypeAppearance(target)
  }

  const base = target.fileType
    ? getFileTypeAppearance(target.fileType)
    : FILE_TYPE_APPEARANCE[FILE_TYPE.OTHER]!

  const ext = extractExtension(target.extension) || extractExtension(target.originalName) || extractExtension(target.name)

  const matchedIcon = EXTENSION_ICON_MAP[ext]

  return matchedIcon
    ? { ...base, icon: matchedIcon }
    : base
}
