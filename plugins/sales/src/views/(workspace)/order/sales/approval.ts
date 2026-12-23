import type { SalesOrderResult } from '#/service/api'
import { defineApproval } from '@panova/framework/plugin'
import { isSalesOrderEditable, SALES_DICT_TYPE } from '#/enums'
import { fetchSalesOrderApprovalPreparation, fetchSalesOrderSubmitApproval } from '#/service/api'
import { SALES_ORDER_ATTACHMENT } from './shared/sales-order-form'

/** 销售订单下单审批：列表的悬浮卡和抽屉、提交和撤销、提交审批弹窗、审批详情左栏共用 */
export default defineApproval<SalesOrderResult>({
  matter: 'sales.order.confirm',
  subject: 'common.entity.salesOrder',
  title: document => document.billNo,
  fields: [
    { key: 'billNo', label: 'fields.billNo' },
    {
      key: 'billType',
      label: 'fields.billType',
      dict: SALES_DICT_TYPE.SALES_BILL_TYPE,
      subtitle: true,
    },
    {
      key: 'amount',
      label: 'fields.amount',
      format: 'amount',
      metric: true,
    },
    { key: 'orgName', label: 'fields.organization', summary: true },
    { key: 'deptName', label: 'fields.department', summary: true },
    { key: 'createdByName', label: 'fields.createdBy' },
    {
      key: 'remark',
      label: 'fields.remark',
      wide: true,
      summary: true,
    },
  ],
  attachment: SALES_ORDER_ATTACHMENT,
  submitPermission: 'sls:order:audit',
  submittable: document => isSalesOrderEditable(document.status),
  scopeOf: document => ({ orgId: document.orgId, deptId: document.deptId }),
  fetchPreparation: fetchSalesOrderApprovalPreparation,
  submit: (id, selection, document) => fetchSalesOrderSubmitApproval(id, {
    ...selection,
    version: document.version,
  }),
})
