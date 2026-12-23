import type { FileFormat, FileTemplateType } from '@panova/framework/enums'
import type { I18nFn } from '@panova/framework/locales'
import type {
  FileTemplateAvailableResult,
  FileTemplateAvailableVariantResult,
  FileTemplateBusinessParams,
} from '@panova/framework/service/api'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import { FILE_FORMAT, FILE_TEMPLATE_TYPE } from '@panova/framework/enums'
import {
  formatLocaleLabel,
  pickLocaleEntry,
  pickPreferredLocale,
  sortLocales,
} from '@panova/framework/locales'
import { fetchFileTemplateAvailable } from '@panova/framework/service/api'
import { queryClient } from '@panova/framework/service/query-client'
import { useAppStore } from '@panova/framework/stores/app'
import { useFileTemplateOptions } from './useFileTemplateOptions'

/** 导出模板查询键前缀，按模板类型、界面语言和业务区分缓存 */
const EXPORT_TEMPLATE_QUERY_KEY = ['file-template', 'available']

/** 导出模板缓存有效期，修改模板后通过 invalidateExportTemplates 清除缓存 */
const EXPORT_TEMPLATE_STALE_MS = 30_000

/** 导出格式的展示顺序 */
const EXPORT_FORMAT_ORDER: readonly FileFormat[] = [
  FILE_FORMAT.XLSX,
  FILE_FORMAT.DOCX,
  FILE_FORMAT.HTML,
  FILE_FORMAT.PDF,
  FILE_FORMAT.CSV,
]

/** 保存或启停模板后，使可用模板缓存失效，下次导出时重新读取 */
export function invalidateExportTemplates() {
  return queryClient.invalidateQueries({ queryKey: EXPORT_TEMPLATE_QUERY_KEY })
}

/**
 * 打开导出时读取业务可用的单据或数据模板，缓存键包含界面语言与模板类型
 *
 * @param business 读取时的业务模块和类型
 * @param templateType 模板类型，默认单据模板
 * @returns 模板列表、读取状态和读取、清空方法
 */
export function useExportTemplates(
  business: () => FileTemplateBusinessParams,
  templateType: FileTemplateType = FILE_TEMPLATE_TYPE.DOCUMENT,
) {
  const appStore = useAppStore()

  return useFileTemplateOptions(async () => {
    const { businessModule, businessType } = business()

    const uiLocale = appStore.locale

    // 关闭弹框时不取消共用的查询，结果留给下次打开，过期结果由 useFileTemplateOptions 丢弃
    return queryClient.fetchQuery({
      queryKey: [
        ...EXPORT_TEMPLATE_QUERY_KEY,
        templateType,
        uiLocale,
        businessModule,
        businessType,
      ],
      queryFn: ({ signal }) => fetchFileTemplateAvailable({
        businessModule,
        businessType,
        templateType,
      }, signal),
      staleTime: EXPORT_TEMPLATE_STALE_MS,
      retry: false,
    })
  })
}

/**
 * 按预设顺序排列导出语言编码，未列出的语言按字母序排在后面
 *
 * @param locales 去重后的语言编码集合
 * @returns 排序后的语言编码数组
 */
export function sortExportLocales(locales: Iterable<string>): string[] {
  return sortLocales(locales)
}

/**
 * 按固定格式顺序排列去重后的文件格式
 *
 * @param formats 文件格式集合
 * @returns 排序后的格式数组
 */
export function sortExportFormats(formats: Iterable<FileFormat>): FileFormat[] {
  const uniqueFormats = Array.from(new Set(formats))

  return uniqueFormats.toSorted((left, right) => {
    const leftIndex = EXPORT_FORMAT_ORDER.indexOf(left)

    const rightIndex = EXPORT_FORMAT_ORDER.indexOf(right)

    const leftOrder = leftIndex === -1
      ? EXPORT_FORMAT_ORDER.length
      : leftIndex

    const rightOrder = rightIndex === -1
      ? EXPORT_FORMAT_ORDER.length
      : rightIndex

    return leftOrder - rightOrder
  })
}

/**
 * 汇总可用模板支持的导出语言
 *
 * @param templates 可用模板列表
 * @returns 排序后的可用语言列表
 */
export function collectTemplateLocales(templates: readonly FileTemplateAvailableResult[]): string[] {
  const locales = new Set<string>()

  for (const template of templates) {
    for (const variant of template.variants ?? []) {
      if (variant.formats.length > 0) {
        locales.add(variant.locale)
      }
    }
  }
  return sortExportLocales(locales)
}

/**
 * 依次尝试指定语言、当前界面语言和默认中文
 *
 * @param locales 可选语言列表
 * @param preferredLocale 调用方传入的预设语言
 * @param uiLocale 当前界面语言
 * @returns 选中的语言编码
 */
export function pickDefaultExportLocale(
  locales: readonly string[],
  preferredLocale?: string,
  uiLocale?: string,
): string {
  return pickPreferredLocale(locales, preferredLocale, uiLocale)
}

/**
 * 取模板在指定导出语言下的版本
 *
 * @param template 可用模板
 * @param locale 目标导出语言
 * @returns 对应的语言版本；未维护时返回 undefined
 */
export function findTemplateVariant(
  template: FileTemplateAvailableResult,
  locale: string,
): FileTemplateAvailableVariantResult | undefined {
  return template.variants?.find(variant => variant.locale === locale && variant.formats.length > 0)
}

/**
 * 选择下拉列表中显示的模板名称，优先使用界面语言，其次是中文，最后取第一个可用版本
 *
 * @param template 可用模板
 * @param uiLocale 当前界面语言
 * @returns 展示用的语言版本
 */
export function pickTemplateDisplayVariant(
  template: FileTemplateAvailableResult,
  uiLocale: string,
): FileTemplateAvailableVariantResult | undefined {
  const variants = (template.variants ?? []).filter(variant => variant.formats.length > 0)

  return pickLocaleEntry(variants, uiLocale)
}

/**
 * 生成语言切换选项，弹层显示简称，弹框显示全称
 *
 * @param locales 语言编码列表
 * @param t 翻译函数
 * @param short 是否使用短标签（中 / EN）
 * @returns 分段按钮组选项
 */
export function buildExportLocaleOptions(
  locales: readonly string[],
  t: I18nFn,
  short = false,
): SelectOption<string>[] {
  return locales.map(locale => ({
    value: locale,
    label: formatLocaleLabel(locale, t, short ? 'short' : 'full'),
  }))
}
