import type { ApprovalSubmitSelection } from '@panova/framework/plugin'
import type { ExportDataCommandParams, ExportTaskCommandParams } from '@panova/framework/service/api'
import type { BaseVO, PageParams } from '@panova/framework/service/types'
import type { SALES_ORDER_STATUS } from '../../enums'

/** 销售订单，字段与后端 SalesOrderVO 对应 */
export interface SalesOrderResult extends BaseVO {
  orgId: string
  orgName?: string
  deptId: string
  deptName?: string
  billNo: string
  billType: string
  amount: number
  remark?: string
  /** 业务状态，审批结果由后端写入 */
  status: SALES_ORDER_STATUS
  /** 租户自定义扩展字段键值映射 */
  extFields?: Record<string, unknown>
}

/** 新增销售订单参数 */
export type SalesOrderCreateParams = Pick<SalesOrderResult, 'orgId' | 'deptId' | 'billType' | 'amount'> & {
  remark?: string
  extFields?: Record<string, unknown>
}

/** 编辑销售订单参数（受控字段被字段权限隐藏时不传，由后端保持原值） */
export type SalesOrderUpdateParams = Pick<SalesOrderResult, 'orgId' | 'deptId'>
  & Partial<Pick<SalesOrderResult, 'billType' | 'amount' | 'remark' | 'extFields'>> & {
    id: string
    version: number
  }

/** 销售订单搜索参数 */
export type SalesOrderSearchParams = Partial<Pick<SalesOrderResult, 'billNo' | 'billType' | 'orgId' | 'deptId'>>

/** 销售订单分页查询参数 */
export type SalesOrderPageParams = SalesOrderSearchParams & PageParams

/** 提交销售订单审批参数，含订单版本号 */
export type SalesOrderApprovalSubmitParams = ApprovalSubmitSelection & Pick<SalesOrderResult, 'version'>

/** 提交审批的准备结果，字段与后端 SalesOrderApprovalPreparationVO 对应；摘要和试算来自同一次读取 */
export interface SalesOrderApprovalPreparationResult {
  /** 订单摘要，带组织和部门名称 */
  document: SalesOrderResult
  /** 按订单当前取值试算的审批路径（具体结构由审批能力提供方解释） */
  preview: unknown
}

/** 批量导出销售订单的请求参数 */
export type SalesOrderExportParams = ExportTaskCommandParams

/** 导出销售订单数据的请求参数 */
export type SalesOrderDatasetExportParams = ExportDataCommandParams

/** 销售订单近 7 日趋势数据，字段与后端 SalesOrderDashboardSummaryVO.DailyTrend 对应 */
export interface SalesOrderDailyTrendPoint {
  /** 日期（yyyy-MM-dd） */
  date: string
  /** 当日新建订单数 */
  orderCount: number
  /** 当日订单金额；当前用户无权查看金额（HIDDEN）时为 null */
  amount: number | null
}

/** 销售订单工作台概览，字段与后端 SalesOrderDashboardSummaryVO 对应 */
export interface SalesOrderDashboardSummaryResult {
  /** 可见范围内订单总数 */
  totalCount: number
  /** 草稿数 */
  draftCount: number
  /** 待审核数 */
  pendingCount: number
  /** 已审核数 */
  approvedCount: number
  /** 已拒绝数 */
  rejectedCount: number
  /** 本月新建订单数 */
  monthOrderCount: number
  /** 本月新建订单金额；当前用户无权查看金额（HIDDEN）时为 null */
  monthAmount: number | null
  /** 近 7 日订单趋势 */
  recentTrend: SalesOrderDailyTrendPoint[]
}
