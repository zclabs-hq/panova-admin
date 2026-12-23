/** 导入范围，区分列表导入和针对单张单据的导入 */
export type ImportPurposeScope = 'LIST' | 'RECORD'

/** 统一导入 JSON 命令参数，对应后端 ImportSubmitCommandDTO */
export interface ImportSubmitCommandParams {
  /** 导入模板 ID */
  templateId: string
  /** 单据 ID，导入范围为 RECORD 时必填 */
  businessId?: Nullable<string>
  /** 导入备注 */
  remark?: Nullable<string>
  /** 扩展参数 */
  extra?: Nullable<Record<string, unknown>>
}

/** 导入请求中的 JSON 参数和待上传文件 */
export interface ImportSubmitParams {
  /** 导入命令参数 */
  command: ImportSubmitCommandParams
  /** 上传的导入文件列表 */
  files: File[]
}

/** 导入结构化错误明细，与后端 ImportErrorDTO 对应 */
export interface ImportErrorResult {
  /** 工作表行号 */
  row?: Nullable<number>
  /** 页码或分片编号 */
  page?: Nullable<number>
  /** 文件名或单据号 */
  file?: Nullable<string>
  /** 失败原因 */
  reason: string
}
