import type { DataTableRowAction } from '@panova/framework/components/data-table'
import type { I18nFn } from '@panova/framework/locales'
import type { SalesOrderResult } from '#/service/api'
import { Paperclip, Pencil, RotateCcwClock, Send, Stamp, Trash, Undo2 } from '@lucide/vue'
import { APPROVAL_LABELS } from '@panova/framework/plugin'
import { useAuthStore } from '@panova/framework/stores/auth'
import { isSalesOrderEditable } from '#/enums'

/** 订单行操作的配置 */
export interface SalesOrderRowActionOptions {
  onOperations: (row: SalesOrderResult) => void | Promise<void>
  onEdit: (row: SalesOrderResult) => void | Promise<void>
  onDelete: (row: SalesOrderResult) => void | Promise<void>
  onAttachments: (row: SalesOrderResult) => void | Promise<void>
  /** 提交或重新提交审批 */
  onSubmitApproval?: (row: SalesOrderResult) => void | Promise<void>
  /** 打开审批抽屉 */
  onApproval?: (row: SalesOrderResult) => void | Promise<void>
  /** 撤销审批 */
  onRevoke?: (row: SalesOrderResult) => void | Promise<void>
  /** 审批相关操作的显示条件，未挂载工作流能力时为空 */
  approval?: SalesOrderApprovalRules
}

/** 审批相关操作的显示条件，由审批接入按当前页的提交情况判断 */
export interface SalesOrderApprovalRules {
  /** 提交过审批 */
  isSubmitted: (row: SalesOrderResult) => boolean
  /** 可以提交审批 */
  canSubmit: (row: SalesOrderResult) => boolean
  /** 显示撤销 */
  canRevoke: (row: SalesOrderResult) => boolean
}

/**
 * 销售订单行内操作
 *
 * @param t 翻译函数
 * @param options 编辑、审批、附件、操作记录和删除的回调
 * @returns 行操作
 */
export function createSalesOrderRowActions(
  t: I18nFn,
  options: SalesOrderRowActionOptions,
): DataTableRowAction<SalesOrderResult>[] {
  const authStore = useAuthStore()

  return [
    {
      key: 'edit',
      tip: t('common.edit'),
      icon: Pencil,
      // 待审核和已审核的订单锁定
      hidden: row => !authStore.hasPerm('sls:order:update') || !isSalesOrderEditable(row.status),
      onClick: row => options.onEdit(row),
    },
    {
      key: 'submitApproval',
      tip: t(APPROVAL_LABELS.submit),
      icon: Send,
      hidden: row => !options.approval || !options.approval.canSubmit(row) || options.approval.isSubmitted(row),
      onClick: row => options.onSubmitApproval?.(row),
    },
    {
      key: 'resubmitApproval',
      tip: t(APPROVAL_LABELS.resubmit),
      icon: Send,
      hidden: row => !options.approval || !options.approval.canSubmit(row) || !options.approval.isSubmitted(row),
      onClick: row => options.onSubmitApproval?.(row),
    },
    {
      key: 'revoke',
      tip: t(APPROVAL_LABELS.revoke),
      icon: Undo2,
      hidden: row => !options.approval || !options.approval.canRevoke(row),
      onClick: row => options.onRevoke?.(row),
    },
    {
      key: 'attachments',
      tip: t('file.attachment.title'),
      icon: Paperclip,
      hidden: () => !authStore.hasPerm('sys:business-file:view'),
      onClick: row => options.onAttachments(row),
    },
    {
      key: 'approval',
      tip: t(APPROVAL_LABELS.view),
      icon: Stamp,
      hidden: row => !options.approval || !options.approval.isSubmitted(row),
      onClick: row => options.onApproval?.(row),
    },
    {
      key: 'operations',
      tip: t('page.sales.order.operationHistory'),
      icon: RotateCcwClock,
      hidden: () => !authStore.hasPerm('log:operation-history:view'),
      onClick: row => options.onOperations(row),
    },
    {
      key: 'delete',
      tip: t('common.delete'),
      icon: Trash,
      separator: true,
      destructive: true,
      hidden: row => !authStore.hasPerm('sls:order:delete') || !isSalesOrderEditable(row.status),
      onClick: row => options.onDelete(row),
    },
  ]
}
