import { SALES_ORDER_STATUS } from './generated'

/**
 * 状态是否允许编辑、删除和提交审批
 *
 * @param status 业务状态
 * @returns 草稿和已拒绝为 true
 */
export function isSalesOrderEditable(status: Nullish<string>): boolean {
  return status === SALES_ORDER_STATUS.DRAFT || status === SALES_ORDER_STATUS.REJECTED
}
