import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { I18nFn } from '@panova/framework/locales'
import type { FileTemplateResult } from '@panova/framework/service/api'
import type {
  FileTemplateGroup,
  FileTemplateRecordRow,
  FileTemplateTableEntry,
} from '../shared'
import { actionsColumn } from '@panova/framework/components/data-table'
import { FILE_FORMAT, FILE_TEMPLATE_TYPE } from '@panova/framework/enums'
import { joinDisplayParts, toDisplayText } from '@panova/utils/display'
import { formatFileSize } from '@panova/utils/file'
import { h } from 'vue'
import {
  DOCUMENT_FORMATS,
  formatDatasetSpanDescriptor,
  preferredGroupRecord,
} from '../shared'

/** 主表列渲染所需的上下文配置 */
export interface FileTemplateColumnOptions {
  /** 当前界面语言 */
  uiLocale: () => string
  /** 语言显示名称 */
  localeLabel: (locale: string) => string
  /** 业务模块显示名称 */
  moduleLabel: (businessModule: string) => string
  /** 业务显示名称 */
  businessLabel: (template: Pick<FileTemplateResult, 'businessModule' | 'businessType'>) => string
  /** 模板组来源文案 */
  originLabel: (group: FileTemplateGroup) => string
}

/**
 * 子表记录的格式显示名称；导入模板没有格式时显示模板文件
 *
 * @param t 翻译函数
 * @param row 模板记录
 * @returns 格式名称
 */
export function recordFormatLabel(t: I18nFn, row: FileTemplateResult): string {
  return row.fileFormat
    ? t(`file.template.format.${row.fileFormat}`)
    : t('page.system.fileTemplate.column.file')
}

/**
 * 生成数据模板的最长时间跨度说明
 *
 * @param t 翻译函数
 * @param maxSpanDays 最长跨度天数
 * @returns 如 `最长 92 天`、`最长 3 年` 或 `不限`
 */
export function formatDatasetSpanText(t: I18nFn, maxSpanDays: Nullable<number> | undefined): string {
  const descriptor = formatDatasetSpanDescriptor(maxSpanDays)

  if (descriptor.kind === 'unlimited') {
    return t('page.system.fileTemplate.dataset.unlimited')
  }
  if (descriptor.kind === 'years') {
    return t('page.system.fileTemplate.dataset.maxYears', { count: descriptor.value })
  }
  return t('page.system.fileTemplate.dataset.maxDays', { count: descriptor.value })
}

/**
 * 导入模板显示用途和允许的格式，单据模板显示输出格式，数据模板另列最长时间跨度
 *
 * @param t 翻译函数
 * @param group 模板组
 * @param uiLocale 当前界面语言
 * @returns 要点文本
 */
export function groupSummaryLabel(t: I18nFn, group: FileTemplateGroup, uiLocale: string): string {
  const lead = preferredGroupRecord(group, uiLocale)

  if (!lead) {
    return toDisplayText(null)
  }

  if (group.templateType === FILE_TEMPLATE_TYPE.IMPORT) {
    const purposeText = lead.purposeName ?? lead.purpose ?? ''

    const formatsText = (lead.allowedFormats ?? []).join(' + ')

    return joinDisplayParts([purposeText, formatsText]) || toDisplayText(null)
  }

  if (group.templateType === FILE_TEMPLATE_TYPE.DOCUMENT) {
    const present = new Set(group.records.map(record => record.fileFormat).filter(Boolean))

    const formats = DOCUMENT_FORMATS
      .filter(format => present.has(format))
      .map(format => t(`file.template.format.${format}`))

    return formats.length
      ? formats.join(' / ')
      : toDisplayText(null)
  }

  if (group.templateType === FILE_TEMPLATE_TYPE.DATASET) {
    const present = [
      ...new Set(group.records.map(record => record.fileFormat).filter((value): value is NonNullable<typeof value> => Boolean(value))),
    ].map(format => t(`file.template.format.${format}`))

    const spanText = formatDatasetSpanText(t, lead.maxSpanDays)

    return joinDisplayParts([
      present.join(' / '),
      spanText,
    ])
  }

  return toDisplayText(null)
}

/**
 * 模板维护主表格列：名称、类型、语言、要点、来源、状态、操作
 *
 * @param t 翻译函数
 * @param options 获取当前语言、业务名称等信息的回调
 * @returns 主表格列定义
 */
export function createFileTemplateColumns(t: I18nFn, options: FileTemplateColumnOptions): DataTableColumn<FileTemplateTableEntry>[] {
  return [
    {
      id: 'name',
      header: t('fields.name'),
      accessorFn: (entry) => {
        if (entry.kind === 'business') {
          return `${options.moduleLabel(entry.businessModule)} / ${options.businessLabel(entry)}`
        }
        return preferredGroupRecord(entry.group, options.uiLocale())?.displayName ?? ''
      },
      size: 250,
      meta: { align: 'left', headerAlign: 'center', ellipsis: true },
    },
    {
      id: 'templateType',
      header: t('page.system.fileTemplate.column.templateType'),
      accessorFn: entry => entry.kind === 'group'
        ? entry.group.templateType
        : '',
      size: 90,
      cell: ({ row }) => {
        if (row.original.kind !== 'group') {
          return null
        }
        return t(`page.system.fileTemplate.shortType.${row.original.group.templateType}`)
      },
    },
    {
      id: 'locales',
      header: t('page.system.fileTemplate.column.locales'),
      accessorFn: (entry) => {
        if (entry.kind !== 'group' || entry.group.templateType === FILE_TEMPLATE_TYPE.IMPORT) {
          return ''
        }
        return joinDisplayParts(entry.group.locales.map(options.localeLabel))
      },
      size: 130,
      cell: ({ row }) => {
        if (row.original.kind !== 'group') {
          return null
        }
        if (row.original.group.templateType === FILE_TEMPLATE_TYPE.IMPORT) {
          return toDisplayText(null)
        }
        return joinDisplayParts(row.original.group.locales.map(options.localeLabel))
      },
    },
    {
      id: 'summary',
      header: t('page.system.fileTemplate.column.summary'),
      accessorFn: entry => entry.kind === 'group'
        ? groupSummaryLabel(t, entry.group, options.uiLocale())
        : '',
      size: 260,
      meta: {
        align: 'left',
        headerAlign: 'center',
        ellipsis: true,
        cellClass: 'text-description-muted',
      },
      cell: ({ row }) => {
        if (row.original.kind !== 'group') {
          return null
        }
        return groupSummaryLabel(t, row.original.group, options.uiLocale())
      },
    },
    {
      id: 'origin',
      header: t('page.system.fileTemplate.column.origin'),
      accessorFn: entry => entry.kind === 'group'
        ? options.originLabel(entry.group)
        : '',
      size: 95,
      cell: ({ row }) => {
        if (row.original.kind !== 'group') {
          return null
        }
        return options.originLabel(row.original.group)
      },
    },
    {
      id: 'status',
      header: t('common.status'),
      accessorFn: entry => entry.kind === 'group'
        ? entry.group.status
        : '',
      size: 95,
    },
    actionsColumn(t, { size: 200 }),
  ]
}

/**
 * PDF 显示同语言的源格式，HTML 标明在线编辑，上传的文件显示名称和大小
 *
 * @param t 翻译函数
 * @param row 模板记录
 * @param localeLabel 根据语言编码获取显示名称的函数
 * @returns 内容摘要文本
 */
function recordContentLabel(t: I18nFn, row: FileTemplateResult, localeLabel: (locale: string) => string): string {
  if (row.fileFormat === FILE_FORMAT.PDF) {
    return row.source
      ? t('page.system.fileTemplate.convertedFromLocale', {
          locale: localeLabel(row.locale),
          format: t(`file.template.format.${row.source}`),
        })
      : toDisplayText(null)
  }
  if (row.fileFormat === FILE_FORMAT.HTML) {
    return t('page.system.fileTemplate.onlineEditor')
  }
  if (row.fileName) {
    return joinDisplayParts([
      row.fileName,
      formatFileSize(Number(row.fileSize ?? 0)),
    ])
  }
  return t('page.system.fileTemplate.fileMissing')
}

/**
 * 单据与数据模板展开后的「语言 × 格式」子表列定义
 *
 * @param t 翻译函数
 * @param localeLabel 根据语言编码获取显示名称的函数
 * @returns 语言、名称、格式、内容、状态与操作列
 */
export function createFileTemplateRecordColumns(
  t: I18nFn,
  localeLabel: (locale: string) => string,
): DataTableColumn<FileTemplateRecordRow>[] {
  return [
    {
      accessorKey: 'locale',
      header: t('page.system.fileTemplate.column.locales'),
      size: 95,
      cell: ({ row }) => localeLabel(row.original.locale),
    },
    {
      accessorKey: 'displayName',
      header: t('fields.name'),
      size: 160,
      meta: {
        align: 'left',
        headerAlign: 'center',
        ellipsis: true,
      },
      cell: ({ row }) => h('span', { title: row.original.displayName }, row.original.displayName),
    },
    {
      accessorKey: 'fileFormat',
      header: t('page.system.fileTemplate.column.format'),
      size: 90,
      cell: ({ row }) => recordFormatLabel(t, row.original),
    },
    {
      id: 'content',
      header: t('page.system.fileTemplate.column.content'),
      size: 240,
      meta: {
        align: 'left',
        headerAlign: 'center',
        ellipsis: true,
        cellClass: 'text-description-muted',
      },
      cell: ({ row }) => recordContentLabel(t, row.original, localeLabel),
    },
    {
      accessorKey: 'status',
      header: t('common.status'),
      size: 120,
    },
    actionsColumn(t, { size: 150 }),
  ]
}
