import type { SalesOrderResult } from '#/service/api'
import { defineOperationLog } from '@panova/framework/mechanisms/operation-log'
import { SALES_DICT_TYPE } from '#/enums'
import { fetchSalesOrderById } from '#/service/api'

/** 销售订单的操作日志：列表的悬浮卡、快速抽屉和完整日志页共用 */
export default defineOperationLog<SalesOrderResult>({
  fetchDetail: fetchSalesOrderById,
  title: detail => detail.billNo,
  subject: 'common.entity.salesOrder',
  fields: {
    orgId: { label: 'fields.organization', lookup: 'org' },
    deptId: { label: 'fields.department', lookup: 'dept' },
    billNo: { label: 'fields.billNo' },
    billType: { label: 'fields.billType', dict: SALES_DICT_TYPE.SALES_BILL_TYPE },
    amount: { label: 'fields.amount', format: 'amount' },
    remark: { label: 'fields.remark' },
    status: { label: 'common.status', dict: SALES_DICT_TYPE.SALES_ORDER_STATUS },
    approvalSubmitted: { label: 'page.sales.order.approvalSubmitted', format: 'boolean' },
    extFields: { label: 'customField.sectionTitle' },
  },
})
