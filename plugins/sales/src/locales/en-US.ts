import type { SalesLocaleSchema } from './zh-CN'

/** 销售订单插件英文语言包 */
const local: SalesLocaleSchema = {
  common: {
    entity: {
      salesOrder: 'Sales order ',
    },
    entityBatch: {
      salesOrders: 'sales orders',
    },
  },
  route: {
    order: {
      title: 'Orders',
      sales: 'Sales Orders',
    },
  },
  menuButton: {
    salesOrderPage: 'Sales Order - List',
    salesOrderDetail: 'Sales Order - Details',
    salesOrderCreate: 'Sales Order - Create',
    salesOrderUpdate: 'Sales Order - Edit',
    salesOrderExport: 'Sales Order - Export documents',
    salesOrderExportData: 'Sales Order - Export data',
    salesOrderImport: 'Sales Order - Import',
    salesOrderAudit: 'Sales Order - Submit for approval',
    salesOrderOperationLog: 'Sales Order - Operation history',
    salesOrderAttachment: 'Sales Order - Attachments',
    salesOrderDelete: 'Sales Order - Delete',
  },
  page: {
    sales: {
      order: {
        datasetAction: 'Export data',
        integerInvalid: 'Enter an integer',
        numberInvalid: 'Enter a valid number',
        optionInvalid: 'Select a valid option',
        operationHistory: 'Operation history',
        createTitle: 'Create Sales Order',
        editTitle: 'Edit Sales Order',
        amountNonNegative: 'Enter an amount that is at least 0',
        billNoAuto: 'Generated after saving',
        amountPrecision: 'Use at most 16 integer digits and 2 decimal places',
        approvalSubmitted: 'Previously submitted for approval',
        permissionsChanged: 'Field permissions changed. Reopen the order',
        createDisabledHint: 'Your role cannot edit some required fields, so creating orders is disabled. Contact an administrator to adjust field permissions',
        importDisabledHint: 'Importing orders is disabled because some required fields are not editable or cannot be imported',
      },
      dashboard: {
        title: 'Sales Order Overview',
        desc: 'Scoped order counts, order value this month, and 7-day new order trend',
        openOrders: 'View orders',
        totalCount: 'Visible Orders',
        monthOrders: 'Orders Created This Month',
        monthAmount: 'Order Value This Month',
        statusDraft: 'Draft {count}',
        statusPending: 'Pending {count}',
        statusApproved: 'Approved {count}',
        statusRejected: 'Rejected {count}',
        recentTrendTitle: 'New orders in last 7 days',
        recentTrendAria: 'Daily new sales order counts over the last 7 days',
        loadFailed: 'Failed to load sales order overview',
      },
    },
  },
}

export default local
