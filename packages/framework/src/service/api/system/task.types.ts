import type { FileFormat, TASK_STATUS } from '@panova/framework/enums'
import type { InstantRange, PageParams } from '@panova/framework/service/types'

// 后台任务的接口类型，字段与后端 SysTaskVO 一一对应

/** 附件上传、打包任务中单个文件的结果，与后端 SysFileTaskResultDTO.File 对应 */
export interface SystemTaskFileOutcome {
  /** 文件在提交时的序号，从 0 开始 */
  index: number
  /** 原始文件名 */
  name: string
  /** 上传登记后的文件 ID；未登记时为空 */
  fileId?: string | null
  /** 失败原因，已按发起时的语言翻译；成功时为空 */
  reason?: string | null
}

/** 后台任务筛选分类 */
export type TaskCategory = 'ALL' | 'IMPORT' | 'DOCUMENT' | 'DATASET' | 'ATTACHMENT'

/** 后台任务源文件摘要，与后端 TaskSourceFileDTO 对应 */
export interface TaskSourceFileResult {
  /** 源文件 ID */
  fileId: string
  /** 原始文件名 */
  name: string
  /** 文件大小（字节） */
  size: number
}

/** 任务结果文件，可为导出文件、ZIP 分包或导入错误清单，与后端 TaskResultFileDTO 对应 */
export interface TaskResultFileResult {
  /** 结果文件 ID */
  fileId: string
  /** 可读文件名 */
  name: string
  /** 文件大小（字节） */
  size: number
  /** 分包范围描述 */
  range?: Nullable<string>
}

/** 任务结构化错误明细，与后端 TaskErrorDTO 对应 */
export interface TaskErrorResult {
  /** 工作表行号 */
  row?: Nullable<number>
  /** 页码或分片号 */
  page?: Nullable<number>
  /** 文件名或单号 */
  file?: Nullable<string>
  /** 失败原因 */
  reason: string
}

/** 文件任务的下载名称及附件或 Excel 明细 */
export interface SystemTaskFilesOutcome {
  /** 可下载的实际成品文件名 */
  fileName?: string
  /** 写入条数 */
  written?: number
  /** 失败条数 */
  failed?: number
  /** 错误文件 ID */
  errorFileId?: Nullable<string>
  /** 错误文件名 */
  errorFileName?: Nullable<string>
  /** 导入校验失败的结构化明细 */
  errors?: TaskErrorResult[]
  /** 逐个文件的结果 */
  files?: (SystemTaskFileOutcome & Partial<TaskResultFileResult>)[]
}

/** 当前用户的一条后台任务 */
export interface SystemTaskResult {
  /** 任务 ID */
  id: string
  /** 任务类型，格式为 `模块:编码` */
  type: string
  /** 按当前语言翻译后的类型名称 */
  typeName: string
  /** 任务分类 */
  category?: TaskCategory
  /** 任务标题，缺失时使用 typeName */
  title?: Nullable<string>
  /** 使用的模板名称 */
  templateName?: Nullable<string>
  /** 导入用途名称 */
  purposeName?: Nullable<string>
  /** 提交任务时填写的备注 */
  remark?: Nullable<string>
  /** 文档导出语言或提交人界面语言 */
  locale?: Nullable<string>
  /** 导出任务所选格式清单 */
  formats?: FileFormat[]
  /** 发起人姓名 */
  createdByName?: Nullable<string>
  status: TASK_STATUS
  businessModule?: string | null
  businessType?: string | null
  businessId?: string | null
  businessNo?: string | null
  total: number
  succeeded: number
  failed: number
  /** 结构按任务类型区分，附件上传和打包为逐个文件的结果 */
  result?: SystemTaskFilesOutcome | null
  /** 源文件 ID（单文件兼容字段） */
  sourceFileId?: Nullable<string>
  /** 源文件名（单文件兼容字段） */
  sourceFileName?: Nullable<string>
  /** 成品文件 ID（单成品兼容字段） */
  resultFileId?: Nullable<string>
  /** 成品文件名（单成品兼容字段） */
  resultFileName?: Nullable<string>
  /** 为 true 时可以下载结果文件 */
  hasResultFile: boolean
  /** 为 true 时可以下载随任务保存的原件，例如导入时上传的工作簿 */
  hasSourceFile: boolean
  /** 源文件清单 */
  sourceFiles?: TaskSourceFileResult[]
  /** 成品/分包/错误文件清单 */
  resultFiles?: TaskResultFileResult[]
  /** 服务端汇总的错误明细，包含行级错误或文件错误 */
  errors?: TaskErrorResult[]
  /** 当前用户是否有权下载源文件 */
  canDownloadSource?: boolean
  /** 当前用户是否有权下载成品/分包/错误文件 */
  canDownloadResult?: boolean
  errorCode?: string | null
  /** 优先显示执行时保存的失败原因，只有错误码时按当前语言显示 */
  errorMessage?: string | null
  /** 结果文件到期时间，到期后不能下载；导入和导出的结果不设到期时间，此字段为空 */
  expiresAt?: string | null
  startedAt?: string | null
  heartbeatAt?: string | null
  finishedAt?: string | null
  createdAt: string
  updatedAt?: Nullable<string>
}

/** 我的任务分页查询参数，与后端 SysTaskMineQueryDTO 对应 */
export interface TaskMineParams extends PageParams {
  /** 任务分类筛选，默认 ALL */
  category?: TaskCategory
  /** 任务状态筛选 */
  status?: Nullable<TASK_STATUS>
  /** 按业务单号、任务参数、结果内容或文件名搜索 */
  keyword?: Nullable<string>
  /** 是否包含面板显示期限以外的已结束任务，仍按选定的日期范围筛选 */
  includeHistory?: boolean
  /** 按创建时间过滤的半开时间范围，[开始, 结束) */
  createdAt?: Nullable<InstantRange>
}

/** 站内提醒连接推送的任务状态和计数，与后端 MessageInboxPushManager.TaskSignal 对应 */
export type SystemTaskSignalResult = Pick<SystemTaskResult, 'id' | 'status' | 'total' | 'succeeded' | 'failed'>
