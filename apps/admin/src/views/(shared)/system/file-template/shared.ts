import type { CommonStatus, FileFormat, FileTemplateOrigin, FileTemplateType } from '@panova/framework/enums'
import type {
  ExportDatasetColumnResult,
  FileTemplateCreateParams,
  FileTemplateGroupParams,
  FileTemplateImportPurposeResult,
  FileTemplatePageResult,
  FileTemplatePreviewParams,
  FileTemplateResult,
  FileTemplateSearchParams,
  FileTemplateUpdateParams,
} from '@panova/framework/service/api'
import { COMMON_STATUS, FILE_BUSINESS_SOURCE, FILE_FORMAT, FILE_TEMPLATE_ORIGIN, FILE_TEMPLATE_TYPE } from '@panova/framework/enums'
import { commonStatusField } from '@panova/framework/lib/form'
import { DEFAULT_HEAD_ROW_NUMBER, getImportHeadRowNumber } from '@panova/framework/lib/import-template'
import {
  compareLocales,
  DEFAULT_LOCALE,
  normalizeLocale,
  pickLocaleEntry,
  sortLocales,
  SUPPORTED_LOCALES,
} from '@panova/framework/locales'
import { isEnumValue, toNullableText } from '@panova/utils/value'
import { z } from 'zod'

/** 组内格式的显示顺序，PDF 由其他格式转换，排在最后 */
export const FILE_FORMAT_ORDER: readonly FileFormat[] = Object.freeze([
  FILE_FORMAT.XLSX,
  FILE_FORMAT.DOCX,
  FILE_FORMAT.HTML,
  FILE_FORMAT.CSV,
  FILE_FORMAT.PDF,
])

/** 单据模板支持的格式顺序 */
export const DOCUMENT_FORMATS: readonly FileFormat[] = Object.freeze([
  FILE_FORMAT.XLSX,
  FILE_FORMAT.DOCX,
  FILE_FORMAT.HTML,
  FILE_FORMAT.PDF,
])

/** PDF 可选的源格式 */
export type PdfSourceFormat = Exclude<FileFormat, `${FILE_FORMAT.PDF}`>

/** HTML 模板的纸张 */
export const TEMPLATE_PAPERS: readonly string[] = Object.freeze(['A4', 'A5', 'Letter'])

/** 新建 HTML 模板时的默认纸张和边距 */
const DEFAULT_PAGE: Readonly<Pick<FileTemplatePageResult, 'paper' | 'landscape' | 'marginTop' | 'marginBottom'>> = Object.freeze({
  paper: 'A4',
  landscape: false,
  marginTop: 25,
  marginBottom: 25,
})

/** 单个导入文件的默认大小上限（MiB） */
export const DEFAULT_IMPORT_FILE_MB = 10

/** 导入模板单个文件大小上限（MiB） */
export const MAX_IMPORT_FILE_MB = 50

/** 单次导入的默认行数上限 */
export const DEFAULT_IMPORT_MAX_ROWS = 5000

/** 表头行数的上限，表头之后才是数据 */
export const MAX_HEAD_ROW_NUMBER = 20

/** 数据模板最长跨度快捷选项，null 表示不限 */
export const DATASET_SPAN_PRESETS: readonly Nullable<number>[] = Object.freeze([31, 92, 365, null])

/** 一年按天换算的基准 */
const DAYS_PER_YEAR = 365

/** 模板类型页签的筛选值 */
export type TemplateTypeFilter = '' | `${FILE_TEMPLATE_TYPE.IMPORT}` | `${FILE_TEMPLATE_TYPE.DOCUMENT}` | `${FILE_TEMPLATE_TYPE.DATASET}`

/** 模板类型的显示顺序 */
const TEMPLATE_TYPE_ORDER: readonly FileTemplateType[] = Object.freeze([
  FILE_TEMPLATE_TYPE.IMPORT,
  FILE_TEMPLATE_TYPE.DOCUMENT,
  FILE_TEMPLATE_TYPE.DATASET,
])

/** 各归属的优先级，同一组模板只显示优先级最高的一份：本工作区优先，其次平台 */
const ORIGIN_RANK: Readonly<Partial<Record<FileTemplateOrigin, number>>> = Object.freeze({
  [FILE_TEMPLATE_ORIGIN.TENANT]: 0,
  [FILE_TEMPLATE_ORIGIN.PLATFORM]: 1,
})

/** 未登记的归属排在最后 */
const UNKNOWN_ORIGIN_RANK = Number.MAX_SAFE_INTEGER

/** 仅供内部存储附件使用、不能配置模板的业务来源编码 */
const NON_TEMPLATE_BUSINESSES: ReadonlySet<string> = new Set([
  FILE_BUSINESS_SOURCE.SYSTEM_TASK,
  FILE_BUSINESS_SOURCE.SYSTEM_TEMPLATE,
  FILE_BUSINESS_SOURCE.SYSTEM_ANNOUNCEMENT,
  FILE_BUSINESS_SOURCE.SYSTEM_MESSAGE_EMAIL_LOGO,
  FILE_BUSINESS_SOURCE.SYSTEM_SIGNATURE,
])

/** 同一业务、模板类型和编码的一组模板，单据与数据模板按语言 × 格式维护 */
export interface FileTemplateGroup {
  /** 分组键 */
  key: string
  /** 业务编码（模块:类型） */
  businessCode: string
  /** 业务模块 */
  businessModule: string
  /** 业务类型 */
  businessType: string
  /** 模板类型 */
  templateType: FileTemplateType
  /** 模板编码 */
  code: string
  /** 当前工作区生效的整组记录，按语言和格式排序 */
  records: FileTemplateResult[]
  /** 组内已包含的语言编码，去重排序 */
  locales: string[]
  /** 生效记录的归属 */
  origin: FileTemplateOrigin
  /** 生效记录是否由本工作区维护，只有本工作区的记录可以编辑 */
  own: boolean
  /** 本工作区的这一组覆盖了继承的模板，可以恢复继承 */
  overriding: boolean
  /** 主行汇总状态：组内任一记录启用即视为启用 */
  status: CommonStatus
}

/** 表格展开行里的一条记录，带上所在的组，操作按组判断能否修改 */
export type FileTemplateRecordRow = FileTemplateResult & {
  /** 记录所在的组 */
  group: FileTemplateGroup
}

/** 在“全部业务”下按模块和业务分组，每组可单独折叠 */
export interface FileTemplateBusinessEntry {
  /** 行类型 */
  kind: 'business'
  /** 表格行标识 */
  id: string
  /** 业务编码 */
  businessCode: string
  /** 业务模块 */
  businessModule: string
  /** 业务类型 */
  businessType: string
  /** 属于该业务的模板组行 */
  children: FileTemplateGroupEntry[]
}

/** 模板组主行 */
export interface FileTemplateGroupEntry {
  /** 行类型 */
  kind: 'group'
  /** 表格行标识 */
  id: string
  /** 模板组 */
  group: FileTemplateGroup
}

/** 模板表格的两类行，分别表示业务分组和模板组 */
export type FileTemplateTableEntry = FileTemplateBusinessEntry | FileTemplateGroupEntry

/** 各类型模板数量统计 */
export interface TemplateTypeCounts {
  /** 全部模板组数 */
  total: number
  /** 导入模板组数 */
  importCount: number
  /** 单据模板组数 */
  documentCount: number
  /** 数据模板组数 */
  datasetCount: number
}

/**
 * 给记录带上所在的组
 *
 * @param group 模板组
 * @param record 组内的记录
 * @returns 展开行和操作用的记录
 */
export function toRecordRow(group: FileTemplateGroup, record: FileTemplateResult): FileTemplateRecordRow {
  return {
    ...record,
    group,
  }
}

/**
 * 本工作区的模板有文件名即可下载，继承的平台模板只允许下载已启用的导入样例
 *
 * @param group 记录所在的组
 * @param record 模板记录
 * @returns 可以下载时为 true
 */
export function canDownloadRecord(group: FileTemplateGroup, record: FileTemplateResult): boolean {
  if (record.templateType === FILE_TEMPLATE_TYPE.IMPORT) {
    return !!record.fileName && (group.own || record.status === COMMON_STATUS.ENABLED)
  }
  return group.own && !!record.fileName
}

/**
 * 已启用且继承自平台的导入模板通过业务接口下载样例
 *
 * @param group 记录所在的组
 * @param record 模板记录
 * @returns 继承的平台导入模板已启用且有样例文件时返回 true
 */
export function isInheritedImportSample(group: FileTemplateGroup, record: FileTemplateResult): boolean {
  return !group.own
    && record.templateType === FILE_TEMPLATE_TYPE.IMPORT
    && !!record.fileName
    && record.status === COMMON_STATUS.ENABLED
}

/**
 * 主行优先显示当前界面语言的记录，其次取简体中文，最后取组内第一条
 *
 * @param group 模板组
 * @param uiLocale 当前界面语言编码
 * @returns 优先展示的记录
 */
export function preferredGroupRecord(group: FileTemplateGroup, uiLocale: string): Nullable<FileTemplateResult> {
  return pickLocaleEntry(group.records, uiLocale) ?? null
}

/**
 * 按名称、本地化名称或编码筛选模板组，忽略大小写和首尾空格
 *
 * @param groups 模板组
 * @param keyword 搜索词
 * @returns 匹配的模板组
 */
export function filterFileTemplateGroups(groups: readonly FileTemplateGroup[], keyword: string): FileTemplateGroup[] {
  const term = keyword.trim().toLowerCase()

  if (!term) {
    return [...groups]
  }
  return groups.filter(group => group.records.some(record =>
    record.displayName.toLowerCase().includes(term)
    || record.name.toLowerCase().includes(term)
    || record.code.toLowerCase().includes(term)))
}

/** 页眉和页脚独立选择显示方式 */
export const TEMPLATE_BANDS: readonly ['header', 'footer'] = ['header', 'footer']

/** 页眉和页脚模式的可选值 */
export const TEMPLATE_BAND_MODES: readonly ['shared', 'hidden', 'custom'] = ['shared', 'hidden', 'custom']

/** 仅自定义模式提交片段源码，切换模式时保留未保存的草稿 */
const bandSchema = z.object({
  mode: z.enum(TEMPLATE_BAND_MODES),
  html: z.string(),
})

/**
 * 还原页眉或页脚设置，旧记录没有覆盖时沿用公共模板
 *
 * @param band 当前片段的配置
 * @returns 页眉页脚草稿状态
 */
function pickBand(band?: Nullable<FileTemplatePageResult['header']>): z.infer<typeof bandSchema> {
  if (!band) {
    return { mode: 'shared', html: '' }
  }
  return {
    mode: band.html?.trim()
      ? 'custom'
      : 'hidden',
    html: band.html ?? '',
  }
}

/**
 * 组装单个片段的覆盖配置
 *
 * @param band 表单中选择的模式和源码
 * @returns 提交到后端的页眉或页脚配置
 */
function buildBand(band: z.infer<typeof bandSchema>): Nullable<FileTemplatePageResult['header']> {
  return band.mode === 'shared'
    ? null
    : {
        html: band.mode === 'custom'
          ? band.html
          : '',
      }
}

/** 文件格式字段校验 */
const fileFormatSchema = z.custom<FileFormat>(value => isEnumValue(FILE_FORMAT, value))

/** 数据模板列配置校验结构 */
const datasetColumnSchema = z.object({
  key: z.string(),
  header: z.string(),
  letter: z.string().nullable().optional(),
  optional: z.boolean(),
  defaultSelected: z.boolean(),
  locked: z.boolean(),
})

/** 导入模板表单字段结构 */
export const importTemplateFormSchema = z.object({
  business: z.string(),
  code: z.string(),
  name: z.string(),
  description: z.string(),
  purpose: z.string(),
  allowedFormats: z.array(fileFormatSchema),
  unlimitedFiles: z.boolean(),
  maxFiles: z.number(),
  maxFileMb: z.number(),
  maxRows: z.number().nullable(),
  headerRow: z.number(),
  fileId: z.string(),
  fileName: z.string(),
  fileSize: z.string(),
  archiveFile: z.boolean(),
  sort: z.number(),
  status: commonStatusField,
})

/** 导入模板表单值 */
export type ImportTemplateFormValues = z.infer<typeof importTemplateFormSchema>

/** 单据模板表单字段结构 */
export const documentTemplateFormSchema = z.object({
  business: z.string(),
  code: z.string(),
  locale: z.string(),
  fileFormat: fileFormatSchema,
  name: z.string(),
  description: z.string(),
  fileId: z.string(),
  fileName: z.string(),
  source: z.custom<PdfSourceFormat | ''>(value => value === '' || (isEnumValue(FILE_FORMAT, value) && value !== FILE_FORMAT.PDF)),
  html: z.string(),
  customCss: z.string(),
  header: bandSchema,
  footer: bandSchema,
  paper: z.string(),
  landscape: z.boolean(),
  marginTop: z.number(),
  marginBottom: z.number(),
  customFields: z.record(z.string(), z.string()),
  archiveFile: z.boolean(),
  sort: z.number(),
  status: commonStatusField,
})

/** 单据模板表单值 */
export type DocumentTemplateFormValues = z.infer<typeof documentTemplateFormSchema>

/** 数据模板文件格式 */
export type DatasetFileFormat = `${FILE_FORMAT.XLSX}` | `${FILE_FORMAT.CSV}`

/** 数据模板表单字段结构 */
export const datasetTemplateFormSchema = z.object({
  business: z.string(),
  code: z.string(),
  locale: z.string(),
  name: z.string(),
  description: z.string(),
  fileFormat: z.custom<'' | DatasetFileFormat>(value =>
    value === '' || value === FILE_FORMAT.XLSX || value === FILE_FORMAT.CSV),
  fileId: z.string(),
  fileName: z.string(),
  fileSize: z.string(),
  columns: z.array(datasetColumnSchema),
  timeField: z.string(),
  maxSpanDays: z.number().nullable(),
  archiveFile: z.boolean(),
  sort: z.number(),
  status: commonStatusField,
})

/** 数据模板表单值 */
export type DatasetTemplateFormValues = z.infer<typeof datasetTemplateFormSchema>

/**
 * 模板所属业务的编码，与 file_business_source 字典的值一致
 *
 * @param template 模板
 * @returns `模块:类型`
 */
export function templateBusinessCode(template: Pick<FileTemplateResult, 'businessModule' | 'businessType'>): string {
  return `${template.businessModule}:${template.businessType}`
}

/**
 * 把业务编码拆成模块和类型，格式不对时返回空对象
 *
 * @param business `模块:类型`
 * @returns 业务模块和业务类型
 */
export function parseTemplateBusiness(business: string): FileTemplateSearchParams {
  // 只按第一个冒号拆分，后面的内容全部作为业务类型
  const separator = business.indexOf(':')

  return separator > 0 && separator < business.length - 1
    ? {
        businessModule: business.slice(0, separator),
        businessType: business.slice(separator + 1),
      }
    : {}
}

/**
 * 判断来源编码是否为可挂模板的单据业务
 *
 * @param business file_business_source 字典的值
 * @returns 是单据业务时为 true
 */
export function isTemplateBusiness(business: string): boolean {
  const { businessModule } = parseTemplateBusiness(business)

  return businessModule != null && !NON_TEMPLATE_BUSINESSES.has(business)
}

/**
 * 模板组的分组键
 *
 * @param template 组内任一记录
 * @returns 业务、模板类型和编码拼成的键
 */
function groupKey(template: Pick<FileTemplateResult, 'businessModule' | 'businessType' | 'templateType' | 'code'>): string {
  return `${templateBusinessCode(template)}/${template.templateType}/${template.code}`
}

/**
 * 按预设的格式顺序排序，没有文件格式的导入模板排在最前
 *
 * @param format 文件格式
 * @returns 排序位置
 */
function formatRank(format: Nullable<FileFormat> | undefined): number {
  return format
    ? FILE_FORMAT_ORDER.indexOf(format)
    : -1
}

/**
 * 模板类型的排序权重
 *
 * @param type 模板类型
 * @returns 排序位置
 */
function templateTypeRank(type: FileTemplateType): number {
  const index = TEMPLATE_TYPE_ORDER.indexOf(type)

  return index >= 0
    ? index
    : Number.MAX_SAFE_INTEGER
}

/**
 * 把模板记录按业务、模板类型和编码分组；每组只保留优先级最高的归属，本工作区的记录优先
 *
 * @param rows 接口返回的全部记录
 * @param ownOrigin 当前工作区维护的归属，租户为 TENANT，平台为 PLATFORM
 * @returns 按业务、模板类型（导入、单据、数据）、排序和编码排列的模板组
 */
export function groupFileTemplates(rows: readonly FileTemplateResult[], ownOrigin: FileTemplateOrigin): FileTemplateGroup[] {
  // 1. 按业务、类型和编码分组，再区分平台与租户的记录
  const layers = new Map<string, Map<FileTemplateOrigin, FileTemplateResult[]>>()

  for (const row of rows) {
    const key = groupKey(row)

    const origins = layers.get(key) ?? new Map<FileTemplateOrigin, FileTemplateResult[]>()

    origins.set(row.origin, [
      ...(origins.get(row.origin) ?? []),
      row,
    ])
    layers.set(key, origins)
  }

  // 2. 同一编码优先取租户的整组记录，组内先按语言再按格式排序
  return [
    ...layers.entries(),
  ]
    .map(([key, origins]): Nullable<FileTemplateGroup> => {
      const origin = [
        ...origins.keys(),
      ].toSorted((a, b) => (ORIGIN_RANK[a] ?? UNKNOWN_ORIGIN_RANK) - (ORIGIN_RANK[b] ?? UNKNOWN_ORIGIN_RANK))[0] ?? ownOrigin

      const records = (origins.get(origin) ?? []).toSorted((a, b) =>
        compareLocales(a.locale, b.locale)
        || formatRank(a.fileFormat) - formatRank(b.fileFormat))

      const first = records[0]

      if (!first) {
        return null
      }

      const locales = sortLocales(records.map(record => record.locale).filter(Boolean))

      return {
        key,
        businessCode: templateBusinessCode(first),
        businessModule: first.businessModule,
        businessType: first.businessType,
        templateType: first.templateType,
        code: first.code,
        records,
        locales,
        origin,
        own: origin === ownOrigin,
        overriding: origin === ownOrigin && origins.size > 1,
        status: records.some(record => record.status === COMMON_STATUS.ENABLED)
          ? COMMON_STATUS.ENABLED
          : COMMON_STATUS.DISABLED,
      }
    })
    .filter((group): group is FileTemplateGroup => group !== null)
    .toSorted((a, b) => {
      const left = a.records[0]

      const right = b.records[0]

      if (!left || !right) {
        return 0
      }
      return a.businessCode.localeCompare(b.businessCode)
        || templateTypeRank(a.templateType) - templateTypeRank(b.templateType)
        || left.sort - right.sort
        || a.code.localeCompare(b.code)
    })
}

/**
 * 统计列表中各类模板的组数
 *
 * @param groups 模板组列表
 * @returns 总数及三类模板计数
 */
export function countTemplateTypes(groups: readonly FileTemplateGroup[]): TemplateTypeCounts {
  let importCount = 0
  let documentCount = 0
  let datasetCount = 0

  for (const group of groups) {
    if (group.templateType === FILE_TEMPLATE_TYPE.IMPORT) {
      importCount += 1
    }
    else if (group.templateType === FILE_TEMPLATE_TYPE.DOCUMENT) {
      documentCount += 1
    }
    else if (group.templateType === FILE_TEMPLATE_TYPE.DATASET) {
      datasetCount += 1
    }
  }

  return {
    total: groups.length,
    importCount,
    documentCount,
    datasetCount,
  }
}

/**
 * 将模板组按业务整理成可折叠的树形表格
 *
 * @param groups 筛选后的模板组
 * @returns 业务分组行列表，每行的 children 包含该业务的模板组
 */
export function buildBusinessEntries(groups: readonly FileTemplateGroup[]): FileTemplateBusinessEntry[] {
  const byBusiness = new Map<string, FileTemplateGroup[]>()

  for (const group of groups) {
    const existing = byBusiness.get(group.businessCode) ?? []

    existing.push(group)
    byBusiness.set(group.businessCode, existing)
  }

  return [
    ...byBusiness.entries(),
  ].map(([businessCode, businessGroups]) => {
    const first = businessGroups[0]

    return {
      kind: 'business',
      id: `biz:${businessCode}`,
      businessCode,
      businessModule: first?.businessModule ?? '',
      businessType: first?.businessType ?? '',
      children: businessGroups.map(group => ({
        kind: 'group',
        id: group.key,
        group,
      })),
    }
  })
}

/**
 * 模板组的接口参数
 *
 * @param group 模板组
 * @returns 业务、模板类型和编码
 */
export function buildFileTemplateGroupParams(group: FileTemplateGroup): FileTemplateGroupParams {
  return {
    businessModule: group.businessModule,
    businessType: group.businessType,
    templateType: group.templateType,
    code: group.code,
  }
}

/**
 * 只列出当前语言缺少的格式，已有同语言的源格式时才允许添加 PDF
 *
 * @param group 模板组，新建模板时为空
 * @param locale 目标语言编码
 * @returns 可添加的格式
 */
export function addableDocumentFormats(group: Nullable<FileTemplateGroup>, locale: string): FileFormat[] {
  const sameLocaleRecords = (group?.records ?? []).filter(record => record.locale === locale)

  const existing = new Set(sameLocaleRecords.map(record => record.fileFormat))

  return DOCUMENT_FORMATS.filter(format => !existing.has(format)
    && (format !== FILE_FORMAT.PDF || sameLocaleRecords.some(record => record.fileFormat && record.fileFormat !== FILE_FORMAT.PDF)))
}

/**
 * 当前模板组中还可添加单据格式的语言
 *
 * @param group 模板组，新建时为空
 * @returns 仍有空余格式的语言编码
 */
export function addableDocumentLocales(group: Nullable<FileTemplateGroup>): string[] {
  return SUPPORTED_LOCALES.filter(locale => addableDocumentFormats(group, locale).length > 0)
}

/**
 * 数据模板组中仍可添加的语言，每种语言对应一份模板文件
 *
 * @param group 模板组，新建时为空
 * @returns 尚未维护数据模板的语言编码
 */
export function addableDatasetLocales(group: Nullable<FileTemplateGroup>): string[] {
  const existing = new Set((group?.records ?? []).map(record => record.locale))

  return SUPPORTED_LOCALES.filter(locale => !existing.has(locale))
}

/**
 * 模板组是否还能通过「添加语言或格式」新增子记录
 *
 * @param group 模板组
 * @returns 单据模板组或数据模板组仍可添加语言或格式时返回 true
 */
export function canAddGroupVariant(group: FileTemplateGroup): boolean {
  if (group.templateType === FILE_TEMPLATE_TYPE.DOCUMENT) {
    return addableDocumentLocales(group).length > 0
  }
  if (group.templateType === FILE_TEMPLATE_TYPE.DATASET) {
    return addableDatasetLocales(group).length > 0
  }
  return false
}

/**
 * 单据模板 PDF 可选的源格式，只取同编码、同语言下已维护的其他格式
 *
 * @param group 模板组
 * @param locale 目标语言编码
 * @returns 源格式清单
 */
export function pdfSourceFormats(group: Nullable<FileTemplateGroup>, locale: string): PdfSourceFormat[] {
  return (group?.records ?? [])
    .filter(record => record.locale === locale)
    .map(record => record.fileFormat)
    .filter((format): format is PdfSourceFormat => format != null && format !== FILE_FORMAT.PDF)
}

/**
 * 判断允许的格式中是否包含表格文件，以便校验行数上限和表头行号
 *
 * @param formats 允许的格式列表
 * @returns 包含 Excel 或 CSV 时为 true
 */
export function hasTabularImportFormat(formats: readonly FileFormat[]): boolean {
  return formats.some(format => format === FILE_FORMAT.XLSX || format === FILE_FORMAT.CSV)
}

/**
 * 将文件数限制在导入用途允许的范围内，只有用途未设上限时才允许选择“不限”
 *
 * @param purpose 选中的导入用途
 * @param unlimitedFiles 是否勾选“不限”
 * @param count 表单填写的数量
 * @returns 规范化后的最多文件数（null 表示不限）
 */
export function clampImportMaxFiles(purpose: Nullable<FileTemplateImportPurposeResult>, unlimitedFiles: boolean, count: number): Nullable<number> {
  if (purpose?.maxFiles != null) {
    return Math.min(Math.max(1, count), purpose.maxFiles)
  }
  return unlimitedFiles
    ? null
    : Math.max(1, count)
}

/**
 * 把数据模板最长时间跨度换算为简洁摘要；`365` 整数倍显示为年，空值或 0 表示不限
 *
 * @param maxSpanDays 最长天数
 * @returns `{ kind, value }` 供页面翻译展示
 */
export function formatDatasetSpanDescriptor(maxSpanDays: Nullable<number> | undefined): { kind: 'unlimited' | 'years' | 'days', value: number } {
  if (maxSpanDays == null || maxSpanDays <= 0) {
    return { kind: 'unlimited', value: 0 }
  }
  if (maxSpanDays % DAYS_PER_YEAR === 0) {
    return { kind: 'years', value: maxSpanDays / DAYS_PER_YEAR }
  }
  return { kind: 'days', value: maxSpanDays }
}

/**
 * 新建导入模板表单初始值
 *
 * @param business 当前筛选的业务
 * @returns 导入模板表单初始值
 */
export function createDefaultImportForm(business: string): ImportTemplateFormValues {
  return {
    business,
    code: '',
    name: '',
    description: '',
    purpose: '',
    allowedFormats: [],
    unlimitedFiles: false,
    maxFiles: 1,
    maxFileMb: DEFAULT_IMPORT_FILE_MB,
    maxRows: DEFAULT_IMPORT_MAX_ROWS,
    headerRow: DEFAULT_HEAD_ROW_NUMBER,
    fileId: '',
    fileName: '',
    fileSize: '',
    archiveFile: false,
    sort: 0,
    status: COMMON_STATUS.ENABLED,
  }
}

/**
 * 从已有导入模板记录回填表单值
 *
 * @param row 模板记录
 * @returns 可回显到表单的值
 */
export function pickImportTemplateForm(row: FileTemplateResult): ImportTemplateFormValues {
  return {
    business: templateBusinessCode(row),
    code: row.code,
    name: row.name,
    description: row.description ?? '',
    purpose: row.purpose ?? '',
    allowedFormats: [
      ...(row.allowedFormats ?? []),
    ],
    unlimitedFiles: row.maxFiles == null,
    maxFiles: row.maxFiles ?? 1,
    maxFileMb: row.maxFileMb ?? DEFAULT_IMPORT_FILE_MB,
    maxRows: row.maxRows ?? null,
    headerRow: getImportHeadRowNumber(row.headerRow),
    fileId: row.fileId ?? '',
    fileName: row.fileName ?? '',
    fileSize: row.fileSize ?? '',
    archiveFile: row.archiveFile,
    sort: row.sort,
    status: row.status,
  }
}

/**
 * 组装导入模板创建或修改的共用内容字段
 *
 * @param value 导入模板表单值
 * @returns 共用内容字段
 */
function buildImportContentParams(value: ImportTemplateFormValues) {
  const tabular = hasTabularImportFormat(value.allowedFormats)

  return {
    name: value.name.trim(),
    description: toNullableText(value.description),
    fileId: value.fileId ? value.fileId : null,
    source: null,
    html: null,
    page: null,
    customFields: null,
    purpose: value.purpose.trim(),
    allowedFormats: [...value.allowedFormats],
    maxFiles: value.unlimitedFiles ? null : value.maxFiles,
    maxFileMb: value.maxFileMb,
    maxRows: tabular ? value.maxRows : null,
    headerRow: tabular ? value.headerRow : null,
    columns: null,
    timeField: null,
    maxSpanDays: null,
    archiveFile: value.archiveFile ? 1 : 0,
    sort: value.sort,
    status: value.status,
  }
}

/**
 * 生成新建导入模板的请求参数；导入模板语言固定为 zh-CN，无固定格式
 *
 * @param value 表单提交值
 * @returns 新建模板请求参数
 */
export function buildImportCreateParams(value: ImportTemplateFormValues): FileTemplateCreateParams {
  const { businessModule = '', businessType = '' } = parseTemplateBusiness(value.business)

  return {
    ...buildImportContentParams(value),
    businessModule,
    businessType,
    templateType: FILE_TEMPLATE_TYPE.IMPORT,
    code: value.code.trim(),
    locale: DEFAULT_LOCALE,
    fileFormat: null,
  }
}

/**
 * 生成修改导入模板的请求参数
 *
 * @param row 原模板记录
 * @param value 表单提交值
 * @returns 修改模板请求参数
 */
export function buildImportUpdateParams(row: FileTemplateResult, value: ImportTemplateFormValues): FileTemplateUpdateParams {
  return {
    ...buildImportContentParams(value),
    version: row.version,
  }
}

/**
 * 新建单据模板或为现有单据模板组添加语言与格式时的初始值
 *
 * @param group 已有模板组，新建组时为空
 * @param business 当前筛选的业务，新建模板时用作默认值
 * @param uiLocale 当前界面语言编码
 * @returns 单据模板表单初始值
 */
export function createDocumentForm(
  group: Nullable<FileTemplateGroup>,
  business: string,
  uiLocale: string,
): DocumentTemplateFormValues {
  const availableLocales = addableDocumentLocales(group)

  const preferred = normalizeLocale(uiLocale)

  const locale = availableLocales.includes(preferred)
    ? preferred
    : (availableLocales[0] ?? preferred)

  const availableFormats = addableDocumentFormats(group, locale)

  const format = availableFormats[0] ?? FILE_FORMAT.XLSX

  const sameLocaleRecord = group?.records.find(record => record.locale === locale)

  const first = group?.records[0]

  const customFields = Object.fromEntries(
    Object.entries(sameLocaleRecord?.customFields ?? first?.customFields ?? {}).map(([key, value]) => [
      key,
      String(value ?? ''),
    ]),
  )

  return {
    business: first
      ? templateBusinessCode(first)
      : business,
    code: first?.code ?? '',
    locale,
    fileFormat: format,
    name: sameLocaleRecord?.name ?? first?.name ?? '',
    description: sameLocaleRecord?.description ?? first?.description ?? '',
    fileId: '',
    fileName: '',
    source: format === FILE_FORMAT.PDF
      ? (pdfSourceFormats(group, locale)[0] ?? '')
      : '',
    html: '',
    customCss: '',
    header: pickBand(),
    footer: pickBand(),
    ...DEFAULT_PAGE,
    customFields,
    archiveFile: sameLocaleRecord?.archiveFile ?? first?.archiveFile ?? false,
    sort: sameLocaleRecord?.sort ?? first?.sort ?? 0,
    status: COMMON_STATUS.ENABLED,
  }
}

/**
 * 从已有单据模板记录回填表单值
 *
 * @param row 模板记录
 * @returns 可回显到表单的值
 */
export function pickDocumentTemplateForm(row: FileTemplateResult): DocumentTemplateFormValues {
  const customFields = Object.fromEntries(Object.entries(row.customFields ?? {}).map(([key, value]) => [
    key,
    String(value ?? ''),
  ]))

  return {
    business: templateBusinessCode(row),
    code: row.code,
    locale: normalizeLocale(row.locale),
    fileFormat: row.fileFormat ?? FILE_FORMAT.XLSX,
    name: row.name,
    description: row.description ?? '',
    fileId: row.fileId ?? '',
    fileName: row.fileName ?? '',
    source: row.source && row.source !== FILE_FORMAT.PDF
      ? row.source
      : '',
    html: row.html ?? '',
    ...DEFAULT_PAGE,
    paper: row.page?.paper ?? DEFAULT_PAGE.paper,
    landscape: row.page?.landscape ?? DEFAULT_PAGE.landscape,
    marginTop: row.page?.marginTop ?? DEFAULT_PAGE.marginTop,
    marginBottom: row.page?.marginBottom ?? DEFAULT_PAGE.marginBottom,
    customCss: row.page?.customCss ?? '',
    header: pickBand(row.page?.header),
    footer: pickBand(row.page?.footer),
    customFields,
    archiveFile: row.archiveFile,
    sort: row.sort,
    status: row.status,
  }
}

/**
 * 组装单据模板创建、修改或预览共用的内容字段
 *
 * @param value 单据模板表单值
 * @returns 共用内容字段
 */
function buildDocumentContentParams(value: DocumentTemplateFormValues) {
  const isHtml = value.fileFormat === FILE_FORMAT.HTML

  const customFields = Object.fromEntries(Object.entries(value.customFields).filter(([, text]) => text.trim()))

  return {
    name: value.name.trim(),
    description: toNullableText(value.description),
    fileId: value.fileFormat === FILE_FORMAT.XLSX || value.fileFormat === FILE_FORMAT.DOCX
      ? (value.fileId ? value.fileId : null)
      : null,
    source: value.fileFormat === FILE_FORMAT.PDF && value.source
      ? value.source
      : null,
    html: isHtml ? value.html : null,
    page: isHtml
      ? {
          customCss: toNullableText(value.customCss),
          header: buildBand(value.header),
          footer: buildBand(value.footer),
          paper: value.paper,
          landscape: value.landscape,
          marginTop: value.marginTop,
          marginBottom: value.marginBottom,
        }
      : null,
    customFields: value.fileFormat !== FILE_FORMAT.PDF && Object.keys(customFields).length
      ? customFields
      : null,
    purpose: null,
    allowedFormats: null,
    maxFiles: null,
    maxFileMb: null,
    maxRows: null,
    headerRow: null,
    columns: null,
    timeField: null,
    maxSpanDays: null,
    archiveFile: value.archiveFile ? 1 : 0,
    sort: value.sort,
    status: value.status,
  }
}

/**
 * 生成新建或预览单据模板的请求参数
 *
 * @param value 表单值
 * @returns 创建或预览请求参数
 */
export function buildDocumentCreateParams(value: DocumentTemplateFormValues): FileTemplateCreateParams {
  const { businessModule = '', businessType = '' } = parseTemplateBusiness(value.business)

  return {
    ...buildDocumentContentParams(value),
    businessModule,
    businessType,
    templateType: FILE_TEMPLATE_TYPE.DOCUMENT,
    code: value.code.trim(),
    locale: value.locale,
    fileFormat: value.fileFormat,
  }
}

/**
 * 生成单据模板示例预览请求参数
 *
 * @param value 表单值
 * @returns 示例预览参数
 */
export function buildDocumentPreviewParams(value: DocumentTemplateFormValues): FileTemplatePreviewParams {
  return buildDocumentCreateParams(value)
}

/**
 * 生成修改单据模板的请求参数
 *
 * @param row 原模板记录
 * @param value 表单值
 * @returns 修改请求参数
 */
export function buildDocumentUpdateParams(row: FileTemplateResult, value: DocumentTemplateFormValues): FileTemplateUpdateParams {
  return {
    ...buildDocumentContentParams(value),
    version: row.version,
  }
}

/**
 * 新建数据模板或为现有数据模板组添加语言时的初始值
 *
 * @param group 已有模板组，新建组时为空
 * @param business 当前筛选的业务
 * @param uiLocale 当前界面语言编码
 * @param defaultTimeField 当前业务登记的首个时间字段
 * @returns 数据模板表单初始值
 */
export function createDatasetForm(
  group: Nullable<FileTemplateGroup>,
  business: string,
  uiLocale: string,
  defaultTimeField = '',
): DatasetTemplateFormValues {
  const availableLocales = addableDatasetLocales(group)

  const preferred = normalizeLocale(uiLocale)

  const locale = availableLocales.includes(preferred)
    ? preferred
    : (availableLocales[0] ?? preferred)

  const first = group?.records[0]

  return {
    business: first
      ? templateBusinessCode(first)
      : business,
    code: first?.code ?? '',
    locale,
    name: first?.name ?? '',
    description: first?.description ?? '',
    fileFormat: '',
    fileId: '',
    fileName: '',
    fileSize: '',
    columns: [],
    timeField: first?.timeField ?? defaultTimeField,
    maxSpanDays: first?.maxSpanDays ?? 92,
    archiveFile: first?.archiveFile ?? false,
    sort: first?.sort ?? 0,
    status: COMMON_STATUS.ENABLED,
  }
}

/**
 * 从已有数据模板记录回填表单值
 *
 * @param row 模板记录
 * @returns 可回显到表单的值
 */
export function pickDatasetTemplateForm(row: FileTemplateResult): DatasetTemplateFormValues {
  const fileFormat = row.fileFormat === FILE_FORMAT.XLSX || row.fileFormat === FILE_FORMAT.CSV
    ? row.fileFormat
    : ''

  return {
    business: templateBusinessCode(row),
    code: row.code,
    locale: normalizeLocale(row.locale),
    name: row.name,
    description: row.description ?? '',
    fileFormat,
    fileId: row.fileId ?? '',
    fileName: row.fileName ?? '',
    fileSize: row.fileSize ?? '',
    columns: (row.columns ?? []).map(column => ({ ...column })),
    timeField: row.timeField ?? '',
    maxSpanDays: row.maxSpanDays ?? null,
    archiveFile: row.archiveFile,
    sort: row.sort,
    status: row.status,
  }
}

/**
 * 公式锁定列一律设为必选，所有必选列都默认勾选
 *
 * @param columns 表单内的列配置
 * @returns 规范化后的列配置
 */
export function normalizeDatasetColumns(columns: readonly ExportDatasetColumnResult[]): ExportDatasetColumnResult[] {
  return columns.map((column) => {
    const optional = column.locked ? false : column.optional

    return {
      ...column,
      optional,
      defaultSelected: !optional
        ? true
        : column.defaultSelected,
    }
  })
}

/**
 * 组装数据模板创建、修改和预览共用的内容字段
 *
 * @param value 数据模板表单值
 * @returns 共用内容字段
 */
function buildDatasetContentParams(value: DatasetTemplateFormValues) {
  return {
    name: value.name.trim(),
    description: toNullableText(value.description),
    fileId: value.fileId ? value.fileId : null,
    source: null,
    html: null,
    page: null,
    customFields: null,
    purpose: null,
    allowedFormats: null,
    maxFiles: null,
    maxFileMb: null,
    maxRows: null,
    headerRow: null,
    columns: normalizeDatasetColumns(value.columns),
    timeField: toNullableText(value.timeField),
    maxSpanDays: value.maxSpanDays,
    archiveFile: value.archiveFile ? 1 : 0,
    sort: value.sort,
    status: value.status,
  }
}

/**
 * 生成新建数据模板的请求参数
 *
 * @param value 表单值
 * @returns 创建请求参数
 */
export function buildDatasetCreateParams(value: DatasetTemplateFormValues): FileTemplateCreateParams {
  const { businessModule = '', businessType = '' } = parseTemplateBusiness(value.business)

  return {
    ...buildDatasetContentParams(value),
    businessModule,
    businessType,
    templateType: FILE_TEMPLATE_TYPE.DATASET,
    code: value.code.trim(),
    locale: value.locale,
    fileFormat: value.fileFormat ? value.fileFormat : null,
  }
}

/**
 * 生成数据模板示例预览请求参数
 *
 * @param value 表单值
 * @returns 示例预览参数
 */
export function buildDatasetPreviewParams(value: DatasetTemplateFormValues): FileTemplatePreviewParams {
  return buildDatasetCreateParams(value)
}

/**
 * 生成修改数据模板的请求参数
 *
 * @param row 原模板记录
 * @param value 表单值
 * @returns 修改请求参数
 */
export function buildDatasetUpdateParams(row: FileTemplateResult, value: DatasetTemplateFormValues): FileTemplateUpdateParams {
  return {
    ...buildDatasetContentParams(value),
    version: row.version,
  }
}

/**
 * 根据原记录的模板类型生成只更新启停状态的请求参数，保留原有配置字段
 *
 * @param row 原模板记录
 * @param nextStatus 切换后的启停状态
 * @returns 修改请求参数
 */
export function buildStatusToggleUpdateParams(row: FileTemplateResult, nextStatus: CommonStatus): FileTemplateUpdateParams {
  if (row.templateType === FILE_TEMPLATE_TYPE.IMPORT) {
    return buildImportUpdateParams(row, {
      ...pickImportTemplateForm(row),
      status: nextStatus,
    })
  }
  if (row.templateType === FILE_TEMPLATE_TYPE.DATASET) {
    return buildDatasetUpdateParams(row, {
      ...pickDatasetTemplateForm(row),
      status: nextStatus,
    })
  }
  return buildDocumentUpdateParams(row, {
    ...pickDocumentTemplateForm(row),
    status: nextStatus,
  })
}
