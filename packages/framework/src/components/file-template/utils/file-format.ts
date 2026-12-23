import type { FileFormat } from '@panova/framework/enums'
import { FILE_FORMAT } from '@panova/framework/enums'

/** 各格式成品的扩展名 */
export const FILE_FORMAT_EXTENSION: Readonly<Record<FileFormat, string>> = Object.freeze({
  [FILE_FORMAT.XLSX]: 'xlsx',
  [FILE_FORMAT.DOCX]: 'docx',
  [FILE_FORMAT.HTML]: 'html',
  [FILE_FORMAT.PDF]: 'pdf',
  [FILE_FORMAT.CSV]: 'csv',
})

/**
 * 根据允许格式生成文件选择框的 accept 属性值
 *
 * @param formats 允许的格式清单
 * @returns 以逗号分隔的扩展名列表，例如 `.xlsx,.csv`
 */
export function formatAccept(formats: readonly FileFormat[]): string {
  return formats.map(format => `.${FILE_FORMAT_EXTENSION[format]}`).join(',')
}

/**
 * 判断文件扩展名是否属于允许的格式集合
 *
 * @param file 用户选择的文件
 * @param formats 允许的格式清单
 * @returns 扩展名匹配任一格式时为 true
 */
export function hasAllowedExtension(file: File, formats: readonly FileFormat[]): boolean {
  const lower = file.name.toLowerCase()

  return formats.some(format => lower.endsWith(`.${FILE_FORMAT_EXTENSION[format]}`))
}

/**
 * 从文件名解析数据模板或上传文件的格式（XLSX / CSV）
 *
 * @param fileName 文件名
 * @returns 识别出的格式，未识别时返回 null
 */
export function detectDatasetFormat(fileName: string): Nullable<typeof FILE_FORMAT.XLSX | typeof FILE_FORMAT.CSV> {
  const lower = fileName.toLowerCase()

  if (lower.endsWith(`.${FILE_FORMAT_EXTENSION[FILE_FORMAT.XLSX]}`))
    return FILE_FORMAT.XLSX
  if (lower.endsWith(`.${FILE_FORMAT_EXTENSION[FILE_FORMAT.CSV]}`))
    return FILE_FORMAT.CSV
  return null
}

/**
 * 成品文件名，非法字符换成下划线
 *
 * @param parts 名称片段，如模板名和单号
 * @param format 导出格式
 * @returns 带扩展名的文件名
 */
export function exportFileName(parts: readonly string[], format: FileFormat): string {
  const base = parts.filter(Boolean).join('-').replace(/[\\/:*?"<>|]/g, '_')

  return `${base || 'export'}.${FILE_FORMAT_EXTENSION[format]}`
}
