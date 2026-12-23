import type {
  ExportDataCommandParams,
  ExportFileCommandParams,
  ExportTaskCommandParams,
  FilterNode,
} from '@panova/framework/service/api'
import type { FileBlobResult } from '@panova/framework/service/types'

/**
 * 单据导出完整弹框的按需预览回调
 *
 * @param recordId 预览的单据 ID
 * @param params 模板编码、格式、语言与水印参数
 * @param signal 取消信号，切换单据或关闭弹框时取消
 * @returns 生成的预览文件和服务端返回的文件名
 */
export type FileTemplateExportPreviewRequest = (
  recordId: string,
  params: ExportFileCommandParams,
  signal: AbortSignal,
) => Promise<FileBlobResult>

/**
 * 单据导出弹层与完整弹框共用的后台导出提交回调
 *
 * @param params 勾选单据 ID、模板编码、语言、格式、输出方式及安全选项
 * @returns 后台导出任务的 ID
 */
export type FileTemplateExportSubmit = (params: ExportTaskCommandParams) => Promise<string>

/**
 * 数据导出弹框的后台导出提交回调
 *
 * @param params 数据模板 ID、导出语言、时间范围、列表筛选条件和按导出顺序排列的列键
 * @returns 后台数据导出任务的 ID
 */
export type FileTemplateExportDatasetSubmit = (params: ExportDataCommandParams) => Promise<string>

/** 导出单据时勾选的一条记录，按勾选顺序列出并用于预览切换 */
export interface FileTemplateExportRecord {
  id: string
  /** 单号，用于预览标题和定位错误 */
  no: string
  /** 单号后面的简要说明，如组织和金额 */
  summary?: string
}

/** 导出数据弹框中一条可点选的列表筛选条件 */
export interface ExportFilterCondition {
  /** 条件唯一键 */
  id: string
  /** 展示的字段名称 */
  label: string
  /** 展示的条件值摘要 */
  valueLabel: string
  /** 传给后端的筛选表达式节点 */
  node: FilterNode
}
