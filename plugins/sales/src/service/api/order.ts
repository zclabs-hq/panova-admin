import type { ExportFileCommandParams } from '@panova/framework/service/api'
import type { FetchRequestContext, IdVersionParams, PageResult } from '@panova/framework/service/types'
import type {
  SalesOrderApprovalPreparationResult,
  SalesOrderApprovalSubmitParams,
  SalesOrderCreateParams,
  SalesOrderDashboardSummaryResult,
  SalesOrderDatasetExportParams,
  SalesOrderExportParams,
  SalesOrderPageParams,
  SalesOrderResult,
  SalesOrderUpdateParams,
} from './order.types'
import { http } from '@panova/framework/service/request'

/**
 * 分页查询销售订单
 *
 * @param data 分页、筛选和排序条件
 * @param context 请求上下文
 * @returns 销售订单分页结果
 */
export function fetchSalesOrderPage(data: SalesOrderPageParams, context?: FetchRequestContext) {
  return http.post<PageResult<SalesOrderResult>>('/sls/order/page', data, { signal: context?.signal })
}

/**
 * 获取销售订单详情
 *
 * @param id 销售订单 ID
 * @returns 销售订单
 */
export function fetchSalesOrderById(id: string) {
  return http.get<SalesOrderResult>(`/sls/order/${id}`)
}

/**
 * 创建销售订单
 *
 * @param data 新增字段
 * @returns 创建结果
 */
export function fetchSalesOrderCreate(data: SalesOrderCreateParams) {
  return http.post('/sls/order', data)
}

/**
 * 更新销售订单
 *
 * @param data 编辑字段
 * @returns 更新结果
 */
export function fetchSalesOrderUpdate(data: SalesOrderUpdateParams) {
  return http.put('/sls/order', data)
}

/**
 * 批量删除销售订单
 *
 * @param items 待删除销售订单的 ID 与版本号列表
 * @returns 删除结果
 */
export function fetchSalesOrderDelete(items: IdVersionParams[]) {
  return http.delete('/sls/order', { data: items })
}

/**
 * 销售订单默认必须审批，审批服务不可用或缺少可用流程时，提交失败，订单状态不变
 * STARTED 表示待审核，AUTO_APPROVED 表示已审核；允许免审的自定义实现返回 NO_FLOW 时，订单也改为已审核
 *
 * @param id 销售订单 ID
 * @param data 订单版本号、发起人自选的审批人和追加的抄送人
 * @returns 提交结果
 */
export function fetchSalesOrderSubmitApproval(id: string, data: SalesOrderApprovalSubmitParams) {
  return http.post<string>(`/sls/order/${id}/submit-approval`, data, { idempotencyKey: 'auto' })
}

/**
 * 提交审批前读取订单摘要并试算审批路径，权限同提交审批，按修改数据范围读取
 * 审批不可用或缺少可用流程时拒绝试算
 *
 * @param id 销售订单 ID
 * @param context 请求上下文
 * @returns 订单摘要和试算结果
 */
export function fetchSalesOrderApprovalPreparation(id: string, context?: FetchRequestContext) {
  return http.get<SalesOrderApprovalPreparationResult>(`/sls/order/${id}/approval-preparation`, undefined, { signal: context?.signal })
}

/**
 * 用单据导出模板预览一张订单，不存档
 *
 * @param id 销售订单 ID
 * @param params 模板编码、语言、格式与水印选项
 * @param signal 取消信号，切换选项或关闭弹窗时取消
 * @returns 生成的预览文件和服务端返回的文件名
 */
export function fetchSalesOrderExportPreview(id: string, params: ExportFileCommandParams, signal?: AbortSignal) {
  return http.file(`/sls/order/${id}/export/preview`, {
    method: 'POST',
    data: params,
    signal,
    timeout: 0,
  })
}

/**
 * 批量导出销售订单
 *
 * @param params 勾选 ID、模板编码、导出语言、格式与交付选项
 * @returns 导出任务 ID
 */
export function fetchSalesOrderExport(params: SalesOrderExportParams) {
  return http.post<string>('/sls/order/export', params)
}

/**
 * 提交订单数据导出任务
 *
 * @param params 数据模板 ID、导出语言、时间范围、列表筛选条件与导出列
 * @returns 数据导出任务 ID
 */
export function fetchSalesOrderDatasetExport(params: SalesOrderDatasetExportParams) {
  return http.post<string>('/sls/order/export-data', params)
}

/**
 * 查询当前用户数据权限范围内的销售订单工作台概览
 *
 * @param context 请求上下文
 * @returns 销售订单工作台概览
 */
export function fetchSalesOrderDashboardSummary(context?: FetchRequestContext) {
  return http.get<SalesOrderDashboardSummaryResult>('/sls/order/dashboard-summary', undefined, { signal: context?.signal })
}
