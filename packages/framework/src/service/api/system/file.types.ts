import type { FILE_UPLOAD_MODE } from '@panova/framework/enums'
import type { BaseVO, PageParams } from '@panova/framework/service/types'

/** 文件列表和详情使用的信息；业务模块、类型、记录 ID 和单号均可单独留空 */
export interface SystemFileResult extends BaseVO {
  originalName: string
  extension: string
  mimeType: string
  fileType: string
  sizeBytes: number
  storageCode: string
  businessModule?: string | null
  businessType?: string | null
  businessId?: string | null
  businessNo?: string | null
  /** 附件类型编码，业务声明了附件类型时才有 */
  category?: string | null
}

/** 普通查询条件，与 SysFileQueryDTO 对应，列表和缩略图共用 */
export type FileSearchParams = Pick<SystemFileResult, 'fileType' | 'storageCode'> & {
  /** 文件名或业务单号 */
  keyword: string
  /** 文件来源编码，格式为 `模块:类型` 或 `模块` */
  businessSource: string
}

/** 文件分页只提交普通条件和分页参数 */
export type FilePageParams = FileSearchParams & PageParams

/** 文件筛选和分享使用的存储信息，包含启用状态和分享时长上限 */
export interface FileStorageResult {
  code: string
  name: string
  provider: string
  /** 是否可接收新上传；停用的存储仍可读取已有文件 */
  enabled: boolean
  supportsSharing: boolean
  maxShareSeconds: number
}

/** 文件存储用量概览 */
export type FileOverviewResult = Pick<SystemFileResult, 'fileType' | 'storageCode' | 'sizeBytes'> & {
  count: number
}

/** 文件分享链接 */
export interface FileShareResult {
  url: string
  expiresAt: string
}

/** 单据文件所属单据，与 SysFileOwnerDTO 对应；查询和下载附件时用于确认文件属于该单据 */
export interface BusinessFileOwnerParams {
  /** 业务模块，例如 sales */
  businessModule: string
  /** 模块内的业务类型，例如 order */
  businessType: string
  /** 业务记录 ID，不是文件 ID */
  businessId: string
}

/** 上传附件时附带的单据信息，单号仅用于展示和搜索 */
export interface BusinessFileUploadParams extends BusinessFileOwnerParams {
  /** 业务单号 */
  businessNo?: string
  /** 附件类型编码，整批相同；业务没有声明附件类型时不传 */
  category?: string
}

/** 后端接收方式上传单个文件时附带的任务信息，与 SysTaskReceiveDTO 对应；所属单据和附件类型取自任务 */
export interface FileUploadReceiveParams {
  /** 准备接口返回的任务 ID */
  taskId: string
  /** 文件在准备请求中的序号，从 0 开始 */
  taskIndex: number
}

/** 准备上传时提交的单个文件 */
export interface FileUploadEntryParams {
  /** 原始文件名 */
  name: string
  /** 文件大小，单位字节 */
  size: number
}

/** 准备上传请求，与 SysFileUploadPrepareDTO 对应，每批最多 maxFiles 个文件 */
export interface FileUploadPrepareParams extends BusinessFileUploadParams {
  /** 本批文件 */
  files: FileUploadEntryParams[]
}

/** 准备结果中单个文件的上传地址或不合格原因 */
export interface FileUploadPrepareOutcome {
  /** 文件在准备请求中的序号 */
  index: number
  /** 直传时的预签名地址，不写日志、不持久化 */
  url?: string | null
  /** 直传时必须原样带上的请求头 */
  headers?: Record<string, string> | null
  /** 不合格原因，为空表示可以上传 */
  reason?: string | null
}

/** 准备上传结果，与 SysFileUploadPrepareVO 对应 */
export interface FileUploadPrepareResult {
  /** 本批对应的后台任务 ID */
  taskId: string
  mode: FILE_UPLOAD_MODE
  /** 直传地址的失效时间 */
  expiresAt?: string | null
  /** 逐个文件的结果，顺序与请求一致 */
  files: FileUploadPrepareOutcome[]
}

/** 附件弹框中的一个附件类型 */
export interface BusinessFileCategoryResult {
  /** 附件类型编码 */
  name: string
  /** 按当前语言翻译后的名称 */
  displayName: string
}

/** 附件弹框的选项，与 SysFileOptionsVO 对应，打开弹框时读取一次 */
export interface BusinessFileOptionsResult {
  /** 业务声明的附件类型，按显示顺序排列；为空表示不区分附件类型 */
  categories: BusinessFileCategoryResult[]
  /** 单个文件大小上限，单位 MiB */
  maxSizeMb: number
  /** 一次最多上传的文件数 */
  maxFiles: number
  /** 一次最多打包的文件数 */
  zipMaxFiles: number
  /** 一次打包的总大小上限，单位 MiB */
  zipMaxSizeMb: number
}

/** 打包下载请求，与 SysFileZipDTO 对应；整批文件都必须属于该单据 */
export interface FileZipParams extends BusinessFileOwnerParams {
  /** 待打包的文件 ID */
  ids: string[]
}

/** 删除附件请求；整批文件都必须属于该单据 */
export interface BusinessFileRemoveParams extends BusinessFileOwnerParams {
  /** 待删除的文件 ID */
  ids: string[]
}

/** 批量读取附件缩略图请求；不属于该单据的文件不返回缩略图 */
export interface BusinessFileThumbnailParams extends BusinessFileOwnerParams {
  /** 需要缩略图的文件 ID，单次最多 BUSINESS_FILE_THUMBNAIL_BATCH_SIZE 个 */
  ids: string[]
}

/** 批量读取返回的单张缩略图 */
export interface FileThumbnailResult {
  /** 文件 ID */
  id: string
  /** 缩略图格式，例如 image/jpeg */
  contentType: string
  /** Base64 编码的图片内容 */
  content: string
}
