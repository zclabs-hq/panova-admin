import type {
  CommonStatus,
  FileFormat,
  FileTemplateOrigin,
  FileTemplateType,
  ImportScope,
} from '@panova/framework/enums'
import type { IdVersionParams } from '@panova/framework/service/types'
import type { FilterGroup } from './table-filter.types'

// 模板管理与导入导出接口类型，字段与后端 SysFileTemplateVO 等契约一致

/** HTML 导出模板的纸张和边距，与 TemplatePageDTO 对应 */
export interface FileTemplatePageResult {
  /** 纸张，A4、A5 或 Letter */
  paper: string
  /** 是否横向打印 */
  landscape: boolean
  /** 上边距，单位毫米 */
  marginTop: number
  /** 下边距，单位毫米 */
  marginBottom: number
  /** 只应用于当前 HTML 模板正文 */
  customCss?: Nullable<string>
  /** 缺省时沿用公共页眉，空源码关闭页眉 */
  header?: Nullable<{ html: string }>
  /** 缺省时沿用公共页脚，空源码关闭页脚 */
  footer?: Nullable<{ html: string }>
}

/** PDF 水印排版样式，与后端 WatermarkLayout 对应 */
export type FileTemplateWatermarkLayout = 'TILE' | 'CENTER'

/** 单据批量导出输出方式，与后端 ExportOutputMode 对应 */
export type ExportOutputModeOption = 'EACH' | 'MERGED_PDF'

/** PDF 水印角度选项 */
export type WatermarkAngle = 0 | 30 | 45

/** PDF 水印参数，对应后端 WatermarkDTO，文字为空时不添加水印 */
export interface FileTemplateWatermarkParams {
  /** 水印文本 */
  text?: Nullable<string>
  /** 水印版式：平铺或居中 */
  layout: FileTemplateWatermarkLayout
  /** 水印角度：0、30 或 45 */
  angle?: Nullable<number>
}

/** 数据导出本地日期范围参数，与后端 ExportTimeRangeDTO 对应（YYYY-MM-DD） */
export interface ExportTimeRangeParams {
  /** 时间字段键 */
  field: string
  /** 起始本地日期，YYYY-MM-DD */
  start?: Nullable<string>
  /** 结束本地日期，YYYY-MM-DD */
  end?: Nullable<string>
}

/** 数据导出可选时间字段，与后端 ExportTimeFieldDTO 对应 */
export interface ExportTimeFieldResult {
  /** 字段键名 */
  key: string
  /** 显示名称 */
  label: string
}

/** 数据模板的导出列定义，对应后端 ExportDatasetColumnDTO */
export interface ExportDatasetColumnResult {
  /** 字段路径键 */
  key: string
  /** 表头名称 */
  header: string
  /** Excel 列字母 */
  letter?: Nullable<string>
  /** 是否允许用户取消勾选 */
  optional: boolean
  /** 是否默认勾选导出 */
  defaultSelected: boolean
  /** 是否为公式列或公式引用的列，锁定列必须导出且相对顺序不变 */
  locked: boolean
}

/** 模板列表中的一条记录，对应 SysFileTemplateVO，单据和数据模板按语言与格式分别维护 */
export interface FileTemplateResult {
  /** 模板 ID */
  id: string
  /** 业务模块，例如 sales */
  businessModule: string
  /** 模块内的业务类型，例如 order */
  businessType: string
  /** 模板类型：导入、单据或数据 */
  templateType: FileTemplateType
  /** 同一工作区、同一业务、同一模板类型内唯一，创建后不能修改 */
  code: string
  /** 模板语言编码，导入模板固定为 zh-CN */
  locale: string
  /** 名称原文或 i18n 键，编辑时回填 */
  name: string
  /** 按当前语言翻译后的名称 */
  displayName: string
  /** 说明原文或 i18n 键 */
  description?: Nullable<string>
  /** 按当前语言翻译后的说明 */
  displayDescription?: Nullable<string>
  /** 单据/数据模板的文件格式，导入模板为空 */
  fileFormat?: Nullable<FileFormat>
  /** 模板文件 ID，HTML、PDF 和没有样例文件的导入模板均为空 */
  fileId?: Nullable<string>
  /** 模板文件名，文件已不可读取时为空 */
  fileName?: Nullable<string>
  /** 模板文件大小，单位字节，按字符串返回 */
  fileSize?: Nullable<string>
  /** 同一编码和语言下用于生成 PDF 的源格式 */
  source?: Nullable<FileFormat>
  /** HTML 正文 */
  html?: Nullable<string>
  /** HTML 的纸张和边距 */
  page?: Nullable<FileTemplatePageResult>
  /** 业务声明的自定义字段在模板里的默认值 */
  customFields?: Nullable<Record<string, unknown>>
  /** 导入用途编码 */
  purpose?: Nullable<string>
  /** 按当前语言翻译后的导入用途名称 */
  purposeName?: Nullable<string>
  /** 导入范围 */
  importScope?: Nullable<ImportScope>
  /** 导入模板允许的文件格式 */
  allowedFormats?: Nullable<FileFormat[]>
  /** 导入模板单次最多文件数，null 表示不限 */
  maxFiles?: Nullable<number>
  /** 导入模板单个文件大小上限（MiB） */
  maxFileMb?: Nullable<number>
  /** 导入模板单次最多行数，null 表示不限制 */
  maxRows?: Nullable<number>
  /** 导入模板的表头行号，从 1 开始 */
  headerRow?: Nullable<number>
  /** 数据模板的列配置 */
  columns?: Nullable<ExportDatasetColumnResult[]>
  /** 数据模板的默认时间字段键 */
  timeField?: Nullable<string>
  /** 数据模板允许的最大时间跨度（天），null 表示不限 */
  maxSpanDays?: Nullable<number>
  /** 是否将导出的成品或按单据导入的原件保存为单据附件 */
  archiveFile: boolean
  sort: number
  status: CommonStatus
  /** 记录归属：本租户或平台 */
  origin: FileTemplateOrigin
  updatedByName?: Nullable<string>
  updatedAt?: Nullable<string>
  /** 乐观锁版本号，修改、删除和整组覆盖恢复时原样提交 */
  version: number
}

/** 模板列表的筛选，与 SysFileTemplateQueryDTO 对应；都不传时返回全部 */
export type FileTemplateSearchParams = Partial<
  Pick<FileTemplateResult, 'businessModule' | 'businessType' | 'templateType' | 'locale'>
> & {
  keyword?: string
}

/** 模板内容，新建、修改和预览共用 */
type FileTemplateContentParams = Pick<
  FileTemplateResult,
  | 'name'
  | 'description'
  | 'fileId'
  | 'source'
  | 'html'
  | 'page'
  | 'customFields'
  | 'purpose'
  | 'allowedFormats'
  | 'maxFiles'
  | 'maxFileMb'
  | 'maxRows'
  | 'headerRow'
  | 'columns'
  | 'timeField'
  | 'maxSpanDays'
  | 'sort'
  | 'status'
> & {
  /** 0 关闭，1 开启 */
  archiveFile: number
}

/** 新建模板记录请求，与 SysFileTemplateCreateDTO 对应 */
export type FileTemplateCreateParams = FileTemplateContentParams
  & Pick<FileTemplateResult, 'businessModule' | 'businessType' | 'templateType' | 'code' | 'locale' | 'fileFormat'>

/** 编辑中模板的示例预览请求参数 */
export type FileTemplatePreviewParams = FileTemplateCreateParams & {
  /** 预览可选水印 */
  watermark?: Nullable<FileTemplateWatermarkParams>
  /** 修改时的模板 ID，新建时不传 */
  id?: Nullable<string>
}

/** 模板修改请求，创建后不能修改业务、类型、编码、语言和格式 */
export type FileTemplateUpdateParams = FileTemplateContentParams & Pick<FileTemplateResult, 'version'>

/** 一组模板 */
export type FileTemplateGroupParams = Pick<FileTemplateResult, 'businessModule' | 'businessType' | 'templateType' | 'code'>

/** 覆盖平台模板组请求 */
export type FileTemplateGroupOverrideParams = FileTemplateGroupParams & {
  /** 来源平台模板组内全部模板的 ID 与版本号 */
  sourceMembers: IdVersionParams[]
}

/** 恢复模板组继承请求 */
export type FileTemplateGroupRestoreParams = FileTemplateGroupParams & {
  /** 本租户该组内全部模板的 ID 与版本号 */
  members: IdVersionParams[]
}

/** 可导出业务清单，与 SysExportBusinessVO 对应 */
export interface FileTemplateExportBusinessResult {
  /** 业务模块 */
  businessModule: string
  /** 业务类型 */
  businessType: string
  /** 本地化后的业务名称 */
  label: string
  /** 是否支持单据模板 */
  supportsDocument: boolean
  /** 是否支持数据模板 */
  supportsDataset: boolean
  /** 可选的时间过滤字段清单 */
  timeFields: ExportTimeFieldResult[]
}

/** 导出字段请求参数 */
export type FileTemplateExportFieldsParams = Pick<FileTemplateResult, 'businessModule' | 'businessType'> & {
  templateType?: FileTemplateType
}

/** 导出模板可用的字段，与 SysExportFieldsVO 对应 */
export interface FileTemplateExportFieldsResult {
  /** 字段路径与 Java 值类型 */
  variables: Record<string, string>
  /** 字段路径与已翻译的显示名称，只列声明了名称的字段 */
  labels: Record<string, string>
  /** 业务声明的自定义字段 */
  customFields: string[]
  /** 示例数据 */
  example: Record<string, unknown>
  /** 可选时间过滤字段清单 */
  timeFields?: ExportTimeFieldResult[]
}

/** 业务登记的一种导入用途，与 SysImportPurposeVO 对应 */
export interface FileTemplateImportPurposeResult {
  /** 导入用途编码 */
  code: string
  /** 按当前语言翻译后的用途名称 */
  label: string
  /** 适用范围：LIST 或 RECORD */
  scope: ImportScope
  /** 支持解析的文件格式 */
  supportedFormats: FileFormat[]
  /** 单次最多允许上传的文件数，null 表示不限 */
  maxFiles: Nullable<number>
}

/** 统一模板接口按业务查询，后端据此校验业务登记的导入或导出权限 */
export type FileTemplateBusinessParams = Pick<FileTemplateResult, 'businessModule' | 'businessType'>

/** 可用模板的查询参数，与 SysFileTemplateAvailableQueryDTO 对应 */
export type FileTemplateAvailableParams = FileTemplateBusinessParams & Pick<FileTemplateResult, 'templateType'> & {
  /** 导入范围筛选（LIST / RECORD） */
  purpose?: ImportScope
}

/** 单据或数据模板在指定语言下的一种文件格式 */
export interface FileTemplateAvailableVariantFormatResult {
  /** 模板记录 ID */
  templateId: string
  /** 格式 */
  fileFormat: FileFormat
  /** 是否存档生成结果 */
  archiveFile?: boolean
  /** PDF 源格式 */
  source?: Nullable<FileFormat>
  /** 数据模板可选列配置 */
  columns?: ExportDatasetColumnResult[]
  /** 数据模板默认时间字段键 */
  timeField?: Nullable<string>
  /** 数据模板默认时间字段显示名称 */
  timeFieldLabel?: Nullable<string>
  /** 数据模板允许的最大时间跨度（天） */
  maxSpanDays?: Nullable<number>
}

/** 同一模板编码下某种语言的名称、说明和可用格式 */
export interface FileTemplateAvailableVariantResult {
  /** 语言编码 */
  locale: string
  /** 该语言下的模板名称 */
  name: string
  /** 该语言下的模板说明 */
  description?: Nullable<string>
  /** 该语言下已维护并启用的格式清单 */
  formats: FileTemplateAvailableVariantFormatResult[]
}

/** 当前工作区内该业务可用的已启用模板，对应 SysAvailableTemplateVO */
export interface FileTemplateAvailableResult {
  /** 导入模板 ID，单据和数据模板从 variants[].formats[].templateId 读取对应记录的 ID */
  id?: Nullable<string>
  templateType: FileTemplateType
  /** 模板编码 */
  code: string
  /** 模板名称 */
  name: string
  /** 模板说明 */
  description?: Nullable<string>
  /** 排序 */
  sort?: Nullable<number>
  /** 业务声明的自定义字段 */
  customFields?: Nullable<string[]>
  /** 单据和数据模板按语言分组的版本列表 */
  variants?: Nullable<FileTemplateAvailableVariantResult[]>
  /** 业务可选时间过滤字段清单 */
  timeFields?: Nullable<ExportTimeFieldResult[]>
  /** 导入用途编码 */
  purpose?: Nullable<string>
  /** 导入用途名称 */
  purposeName?: Nullable<string>
  /** 导入范围 */
  scope?: Nullable<ImportScope>
  /** 导入允许的文件格式 */
  allowedFormats?: Nullable<FileFormat[]>
  /** 导入最多文件数，null 表示不限 */
  maxFiles?: Nullable<number>
  /** 导入单文件大小上限（MiB） */
  maxFileMb?: Nullable<number>
  /** 导入单次最多行数 */
  maxRows?: Nullable<number>
  /** 导入表头行号 */
  headerRow?: Nullable<number>
  /** 导入模板是否上传了样例文件 */
  hasSampleFile?: Nullable<boolean>
  /** 存档文件开关 */
  archiveFile?: Nullable<boolean>
  /** 导入模板的文件名 */
  fileName?: Nullable<string>
  /** 导入模板的文件大小，单位字节，按字符串返回 */
  fileSize?: Nullable<string>
}

/** 本次生成时覆盖的品牌，与 TemplateBrandDTO 对应；不传的字段取工作区设置 */
export interface FileTemplateBrandParams {
  logoFileId?: Nullable<string>
  companyName?: Nullable<string>
  footer?: Nullable<string>
}

/** 单据预览参数，与 ExportFileCommandDTO 对应；记录 ID 取自业务接口的 URL */
export interface ExportFileCommandParams {
  templateCode: string
  format: FileFormat
  /** 目标导出语言编码 */
  locale?: string
  brand?: Nullable<FileTemplateBrandParams>
  /** 业务声明的自定义字段的本次值 */
  customFields?: Nullable<Record<string, unknown>>
  /** PDF 水印 */
  watermark?: Nullable<FileTemplateWatermarkParams>
}

/** 批量导出的范围：按勾选顺序的 ID，或业务列表已应用的筛选条件 */
export type ExportTaskRangeParams =
  | { recordIds: string[], query?: never }
  | { query: object, recordIds?: never }

/** 批量导出单据任务参数，与 ExportTaskCommandDTO 对应 */
export type ExportTaskCommandParams = ExportTaskRangeParams & Omit<ExportFileCommandParams, 'format'> & {
  formats: FileFormat[]
  /** 批量导出方式，逐张生成并打包或合并为一份 PDF */
  outputMode?: Nullable<ExportOutputModeOption>
  /** PDF 打开密码 */
  password?: Nullable<string>
}

/** 数据导出参数，与后端 ExportDataCommandDTO 对应，必须指定数据模板 */
export interface ExportDataCommandParams {
  /** 数据模板 ID */
  templateId: string
  /** 目标导出语言编码 */
  locale: string
  /** 本地日期范围，包含起止日，模板限制最大跨度时必填 */
  timeRange?: Nullable<ExportTimeRangeParams>
  /** 应用的列表高级筛选条件 */
  filter?: Nullable<FilterGroup>
  /** 按导出顺序排列的列键，须保留必选列和锁定列，锁定列之间的顺序不变 */
  columns: string[]
}

/** 数据模板文件的识别结果 */
export interface DatasetTemplateInspectResult {
  /** 是否识别为有效数据模板 */
  valid: boolean
  /** 表头行号 */
  headerRow?: Nullable<number>
  /** 数据模板行号 */
  dataRow?: Nullable<number>
  /** 识别出的列清单及公式锁定标记 */
  columns: ExportDatasetColumnResult[]
  /** 无法识别的占位符 */
  unknownPlaceholders: string[]
}
