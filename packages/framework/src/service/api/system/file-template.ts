import type {
  DatasetTemplateInspectResult,
  FileTemplateAvailableParams,
  FileTemplateAvailableResult,
  FileTemplateBusinessParams,
  FileTemplateCreateParams,
  FileTemplateExportBusinessResult,
  FileTemplateExportFieldsParams,
  FileTemplateExportFieldsResult,
  FileTemplateGroupOverrideParams,
  FileTemplateGroupRestoreParams,
  FileTemplateImportPurposeResult,
  FileTemplatePreviewParams,
  FileTemplateResult,
  FileTemplateSearchParams,
  FileTemplateUpdateParams,
} from './file-template.types'
import type { SystemFileResult } from './file.types'
import { FILE_TRANSFER_TIMEOUT_MS, http } from '@panova/framework/service/request'
import { toNullableNumber } from '@panova/utils/value'

/**
 * 把未设置的导入限制转为 null，避免将文件数上限误判为 0
 * @param template 模板记录或业务可用模板
 */
function importLimits(template: FileTemplateResult | FileTemplateAvailableResult) {
  return {
    maxFiles: toNullableNumber(template.maxFiles ?? ''),
    maxFileMb: toNullableNumber(template.maxFileMb ?? ''),
    maxRows: toNullableNumber(template.maxRows ?? ''),
    headerRow: toNullableNumber(template.headerRow ?? ''),
  }
}

/**
 * 当前工作区维护的模板，租户另含平台模板；含已停用
 * @param params 业务、模板类型、语言和关键词筛选
 * @param signal 取消信号
 */
export async function fetchFileTemplates(params: FileTemplateSearchParams, signal?: AbortSignal) {
  const rows = await http.get<FileTemplateResult[]>('/sys/file-template', params, { signal })

  return rows.map(row => ({
    ...row,
    ...importLimits(row),
    maxSpanDays: toNullableNumber(row.maxSpanDays ?? ''),
  }))
}

/**
 * 已注册导出器的业务及其支持的模板类型和时间字段
 * @param signal 取消信号
 */
export function fetchFileTemplateExportBusinesses(signal?: AbortSignal) {
  return http.get<FileTemplateExportBusinessResult[]>('/sys/file-template/export-business', undefined, { signal })
}

/**
 * 业务的导出字段、自定义字段、示例数据与时间字段
 * @param params 业务模块、类型与可选模板类型
 * @param signal 取消信号
 */
export function fetchFileTemplateExportFields(params: FileTemplateExportFieldsParams, signal?: AbortSignal) {
  return http.get<FileTemplateExportFieldsResult>('/sys/file-template/export-fields', params, { signal })
}

/**
 * 业务登记的导入用途清单，编辑导入模板时选择
 * @param params 业务模块和类型
 * @param signal 取消信号
 */
export async function fetchFileTemplateImportPurposes(params: FileTemplateBusinessParams, signal?: AbortSignal) {
  const rows = await http.get<FileTemplateImportPurposeResult[]>('/sys/file-template/import-purposes', params, { signal })

  return rows.map(row => ({
    ...row,
    maxFiles: toNullableNumber(row.maxFiles ?? ''),
  }))
}

/**
 * 识别上传的数据模板文件（Excel 或 CSV），返回表头与列锁定信息
 * @param file 上传的模板文件
 * @param params 业务模块和类型
 * @param signal 取消信号
 */
export function fetchFileTemplateDatasetInspect(
  file: File,
  params: FileTemplateBusinessParams,
  signal?: AbortSignal,
) {
  const form = new FormData()

  form.append('file', file)
  form.append('businessModule', params.businessModule)
  form.append('businessType', params.businessType)
  return http.post<DatasetTemplateInspectResult>('/sys/file-template/dataset/inspect', form, {
    headers: { 'Content-Type': undefined },
    signal,
    timeout: FILE_TRANSFER_TIMEOUT_MS,
  })
}

/**
 * 上传模板文件，保存模板时再绑定
 * @param file 模板文件
 * @param signal 取消信号
 */
export function fetchFileTemplateUpload(file: File, signal?: AbortSignal) {
  const form = new FormData()

  form.append('file', file)
  return http.post<SystemFileResult>('/sys/file-template/upload', form, {
    headers: { 'Content-Type': undefined },
    signal,
    timeout: FILE_TRANSFER_TIMEOUT_MS,
  })
}

/**
 * 新建模板记录，单据和数据模板按语言与格式分别保存
 * @param params 新建内容
 */
export function fetchFileTemplateCreate(params: FileTemplateCreateParams) {
  return http.post<string>('/sys/file-template', params)
}

/**
 * 修改模板记录；文件变化时旧文件随之删除
 * @param id 模板 ID
 * @param params 修改内容
 */
export function fetchFileTemplateUpdate(id: string, params: FileTemplateUpdateParams) {
  return http.put<void>(`/sys/file-template/${id}`, params)
}

/**
 * 删除本工作区的模板记录及其文件，被同语言 PDF 用作源格式的记录不能删除
 * @param id 模板 ID
 * @param version 模板版本号
 */
export function fetchFileTemplateDelete(id: string, version: number) {
  return http.delete<void>(`/sys/file-template/${id}`, {
    data: { version },
  })
}

/**
 * 租户以平台的整组模板为基础，在本工作区另存一份
 * @param params 模板组与模板组及来源平台各模板的 ID 与版本号
 */
export function fetchFileTemplateGroupOverride(params: FileTemplateGroupOverrideParams) {
  return http.post<void>('/sys/file-template/group/override', params)
}

/**
 * 删除本工作区这一组模板，回到继承的模板
 * @param params 模板组与模板组及本租户各模板的 ID 与版本号
 */
export function fetchFileTemplateGroupRestore(params: FileTemplateGroupRestoreParams) {
  return http.post<void>('/sys/file-template/group/restore', params)
}

/**
 * 下载本工作区模板的文件
 * @param id 模板 ID
 * @param signal 取消信号
 */
export function fetchFileTemplateContent(id: string, signal?: AbortSignal) {
  return http.blob(`/sys/file-template/content/${id}`, { signal, timeout: 0 })
}

/**
 * 用示例数据填充编辑中的模板，不保存
 * @param params 编辑中的内容（含编辑时模板 ID、语言与可选水印）
 * @param signal 取消信号
 */
export function fetchFileTemplatePreview(params: FileTemplatePreviewParams, signal?: AbortSignal) {
  return http.blob('/sys/file-template/preview', {
    method: 'POST',
    data: params,
    signal,
  })
}

/**
 * 获取当前业务可用的导入、单据或数据模板，单据和数据模板按编码汇总各语言版本
 * @param params 业务、模板类型与可选导入用途范围
 * @param signal 取消信号
 */
export async function fetchFileTemplateAvailable(params: FileTemplateAvailableParams, signal?: AbortSignal) {
  const rows = await http.get<FileTemplateAvailableResult[]>('/sys/file-template/available', params, { signal })

  return rows.map(row => ({
    ...row,
    ...importLimits(row),
  }))
}

/**
 * 下载业务可用的导入模板文件，服务端确认模板属于该业务且已启用
 * @param id 模板 ID
 * @param params 业务模块和类型
 * @param signal 取消信号
 */
export function fetchFileTemplateAvailableContent(id: string, params: FileTemplateBusinessParams, signal?: AbortSignal) {
  return http.file(`/sys/file-template/available/${id}/content`, { params, signal, timeout: 0 })
}
