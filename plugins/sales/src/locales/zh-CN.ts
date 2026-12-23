/** 销售订单插件中文语言包 */
const local = {
  common: {
    entity: {
      salesOrder: '销售订单',
    },
    entityBatch: {
      salesOrders: '张销售订单',
    },
  },
  route: {
    order: {
      title: '订单管理',
      sales: '销售订单',
    },
  },
  menuButton: {
    salesOrderPage: '销售订单-列表',
    salesOrderDetail: '销售订单-详情',
    salesOrderCreate: '销售订单-新增',
    salesOrderUpdate: '销售订单-编辑',
    salesOrderExport: '销售订单-导出单据',
    salesOrderExportData: '销售订单-导出数据',
    salesOrderImport: '销售订单-导入订单',
    salesOrderAudit: '销售订单-提交审批',
    salesOrderOperationLog: '销售订单-操作记录',
    salesOrderAttachment: '销售订单-附件',
    salesOrderDelete: '销售订单-删除',
  },
  page: {
    sales: {
      order: {
        datasetAction: '导出数据',
        integerInvalid: '请输入整数',
        numberInvalid: '请输入有效数字',
        optionInvalid: '请选择有效选项',
        operationHistory: '操作记录',
        createTitle: '新增销售订单',
        editTitle: '编辑销售订单',
        amountNonNegative: '请输入不小于 0 的金额',
        billNoAuto: '保存后自动生成',
        amountPrecision: '金额最多 16 位整数、2 位小数',
        approvalSubmitted: '是否曾提交审批',
        permissionsChanged: '字段权限已变化，请重新打开订单',
        createDisabledHint: '当前角色无权编辑部分必填字段，暂不可新建订单，请联系管理员调整字段权限',
        importDisabledHint: '当前角色无权编辑部分必填字段或存在不支持导入的必填自定义字段，暂不可导入订单',
      },
      dashboard: {
        title: '销售订单概览',
        desc: '按数据权限统计可见订单数、本月新建订单金额与近 7 日新增趋势',
        openOrders: '查看订单',
        totalCount: '可见订单数',
        monthOrders: '本月新增订单',
        monthAmount: '本月新建订单金额',
        statusDraft: '草稿 {count}',
        statusPending: '待审核 {count}',
        statusApproved: '已审核 {count}',
        statusRejected: '已拒绝 {count}',
        recentTrendTitle: '近 7 日新建订单',
        recentTrendAria: '近 7 日每日新建销售订单数量分布',
        loadFailed: '销售订单概览加载失败',
      },
    },
  },
}

/** 销售订单插件文案结构 */
export type SalesLocaleSchema = typeof local

export default local
