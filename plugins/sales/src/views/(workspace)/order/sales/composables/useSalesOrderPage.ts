import type { IndexedTableFieldPermissions } from '@panova/framework/mechanisms/field-permission'
import type { TableCustomFieldResult } from '@panova/framework/service/api'
import type { SalesOrderResult, SalesOrderSearchParams } from '#/service/api'
import type { SalesOrderFormValues } from '../shared/sales-order-form'
import { useBusinessAttachment } from '@panova/framework/components/business-file'
import { selectionColumn } from '@panova/framework/components/data-table'
import { useTableInitialize } from '@panova/framework/composables/table-filter'
import { useTablePage } from '@panova/framework/composables/table-page'
import { useDict } from '@panova/framework/composables/useDict'
import { withVersion } from '@panova/framework/lib/version'
import {
  EMPTY_INVALID_FIELD_PERMISSIONS,
  indexTableFieldPermissions,
  isFieldHidden,
} from '@panova/framework/mechanisms/field-permission'
import { useOperationLogSheet } from '@panova/framework/mechanisms/operation-log'
import { useAuthStore } from '@panova/framework/stores/auth'
import { useCapability } from '@panova/kit'
import { toast } from '@panova/ui/lib/toast'
import { joinDisplayParts } from '@panova/utils/display'
import { isEqual } from 'es-toolkit'
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { SALES_TABLE_KEY } from '#/constants'
import { SALES_DICT_TYPE } from '#/enums'
import {
  fetchSalesOrderById,
  fetchSalesOrderCreate,
  fetchSalesOrderDelete,
  fetchSalesOrderPage,
  fetchSalesOrderUpdate,
} from '#/service/api'
import salesOrderApproval from '../approval'
import {
  buildSalesOrderCreateParams,
  buildSalesOrderUpdateParams,
  SALES_ORDER_ATTACHMENT,
} from '../shared/sales-order-form'
import { createSalesOrderRowActions } from '../table/actions'
import { createSalesOrderColumns } from '../table/columns'
import { useSalesOrderFileTemplate } from './useSalesOrderFileTemplate'

/** 销售订单页面要求字段权限分组必须包含的固定受控键 */
const REQUIRED_SALES_ORDER_FIELD_KEYS: readonly string[] = ['billType', 'amount', 'remark']

/**
 * 销售订单列表、字段权限和审批操作
 *
 * @returns 表格、权限状态与行操作
 */
export function useSalesOrderPage() {
  const { t } = useI18n()

  /** 操作记录入口按查看权限显示 */
  const authStore = useAuthStore()

  /** 订单的操作记录抽屉 */
  const operationLog = useOperationLogSheet()

  /** 订单附件弹框的列表、上传和删除流程 */
  const attachments = useBusinessAttachment(SALES_ORDER_ATTACHMENT)

  /** 单据类型的字典选项 */
  const billTypeDict = useDict(SALES_DICT_TYPE.SALES_BILL_TYPE)

  /** 订单状态字典 */
  const statusDict = useDict(SALES_DICT_TYPE.SALES_ORDER_STATUS)

  /** 运行时按编码读取自定义字典字段文案 */
  const dict = useDict()

  /** 工作流插件注册的审批能力；未安装或后端未启用工作流模块时为 undefined */
  const approvalCapability = useCapability('plugin:approval')

  /** 列表和表单共用一次初始化 */
  const tableInit = useTableInitialize(SALES_TABLE_KEY.WORKSPACE_SALES_ORDER, { fieldPermissions: true })

  // 保存列宽只替换布局，权限和自定义字段未变时复用原索引
  const permissionGroups = computed(() => tableInit.data.value?.fieldPermissions)

  const customFields = computed(() => tableInit.data.value?.customFields)

  const indexedPermissions = computed(() => customFields.value
    ? indexTableFieldPermissions(permissionGroups.value, REQUIRED_SALES_ORDER_FIELD_KEYS, customFields.value)
    : undefined,
  )

  /** 重新读取权限时先隐藏受控字段，不沿用上一次的授权 */
  const loadedPermissions = computed(() =>
    tableInit.isSuccess.value && tableInit.fetchStatus.value === 'idle'
      ? indexedPermissions.value
      : undefined,
  )

  /** 权限分组完整后才允许提交表单 */
  const fieldPermissionsReady = computed(() => loadedPermissions.value != null)

  /** 权限缺失时，受控字段不可见也不可编辑 */
  const fieldPermissions = computed<IndexedTableFieldPermissions>(() =>
    loadedPermissions.value ?? EMPTY_INVALID_FIELD_PERMISSIONS,
  )

  /** 当前用户可见的启用自定义字段定义，未就绪或校验失败时不展示 */
  const customFieldDefs = computed<readonly TableCustomFieldResult[]>(() =>
    fieldPermissionsReady.value
      ? (customFields.value ?? [])
      : [],
  )

  /** 是否允许新建订单，直接使用后端下发的受限标识 */
  const canCreateOrder = computed(() =>
    fieldPermissionsReady.value && tableInit.data.value?.createRestricted === false,
  )

  /** 是否允许导入订单，直接使用后端下发的受限标识 */
  const canImportOrder = computed(() =>
    fieldPermissionsReady.value && tableInit.data.value?.importRestricted === false,
  )

  /**
   * 提交前确认统一初始化已完成且权限分组有效，必要时重新请求
   */
  async function ensureFieldPermissionsReady() {
    if (fieldPermissionsReady.value) {
      return
    }

    const result = await tableInit.refetch({ cancelRefetch: false })

    if (!fieldPermissionsReady.value) {
      throw result.error ?? new Error(t('common.loadFailed'))
    }
  }

  /**
   * 操作记录和导出摘要只展示当前可见的单据类型
   * @param row 当前订单
   */
  function visibleBillTypeLabel(row: SalesOrderResult) {
    return !isFieldHidden(fieldPermissions.value, 'billType') && row.billType != null
      ? billTypeDict.label(row.billType)
      : ''
  }

  /**
   * 打开订单的操作记录抽屉，标题下方显示单据号和类型，顶部显示创建和最后修改
   *
   * @param row 当前行
   */
  function showOperations(row: SalesOrderResult) {
    const subtitle = joinDisplayParts([
      row.billNo,
      visibleBillTypeLabel(row),
    ])

    operationLog.show(row.id, subtitle, row)
  }

  /** 选择列与订单业务列；没有操作日志权限时单据号旁不显示操作记录，未启用审批能力时隐藏进度悬浮卡 */
  const columns = computed(() => [
    selectionColumn<SalesOrderResult>(),
    ...createSalesOrderColumns(t, {
      billTypeOptions: billTypeDict.options.value,
      statusDict,
      onOperations: authStore.hasPerm('log:operation-history:view')
        ? showOperations
        : undefined,
      ApprovalPeek: approvalCapability.value?.Peek,
      instanceIdOf,
      onApproval: showApproval,
      fieldPermissions: fieldPermissions.value,
      customFieldDefs: customFieldDefs.value,
      dict,
    }),
  ])

  /** 订单分页、编辑和删除的统一页面流程 */
  const page = useTablePage<SalesOrderResult, SalesOrderFormValues, SalesOrderSearchParams>({
    table: {
      tableKey: SALES_TABLE_KEY.WORKSPACE_SALES_ORDER,
      fetchPage: fetchSalesOrderPage,
      columns,
      defaultSearchParams: () => ({ billNo: '', billType: '' }),
      tableFilter: 'custom',
      initialization: tableInit,
    },
    form: {
      create: async (value) => {
        await ensureFieldPermissionsReady()
        return fetchSalesOrderCreate(buildSalesOrderCreateParams(value, fieldPermissions.value, customFieldDefs.value))
      },
      update: async (row, value) => {
        await ensureFieldPermissionsReady()
        return fetchSalesOrderUpdate(buildSalesOrderUpdateParams(row, value, fieldPermissions.value, customFieldDefs.value))
      },
    },
    remove: {
      api: (_ids, rows) => fetchSalesOrderDelete(rows.map(withVersion)),
      message: row => t('common.deleteConfirm', {
        target: t('common.entity.salesOrder'),
        name: row?.billNo ?? '',
      }),
      selectedMessage: count => t('common.batchDeleteConfirm', {
        count,
        target: t('common.entityBatch.salesOrders'),
      }),
    },
  })

  /** 接口成功但权限分组不完整时也要重试，网络错误和布局冲突由表格处理 */
  async function refresh() {
    if (tableInit.isSuccess.value && !fieldPermissionsReady.value && !tableInit.hasLayoutConflict()) {
      await Promise.all([
        tableInit.refetch({ cancelRefetch: false }),
        page.table.refresh(),
      ])
      return
    }
    await page.table.refresh()
  }

  /** 提交审批、撤销和审批抽屉；查询键在创建时就会读取当前页的订单，所以放在表格之后创建 */
  const approval = approvalCapability.value?.useApprovalRows(salesOrderApproval, {
    rows: () => page.table.data.value,
    refresh: () => page.table.refresh(),
  }) ?? null

  /**
   * 订单最近一次审批的实例 ID；列定义先于审批接入创建，渲染单元格时再读取
   *
   * @param row 订单
   * @returns 实例 ID；没有提交过或未启用审批能力时为 undefined
   */
  function instanceIdOf(row: SalesOrderResult): string | undefined {
    return approval?.instanceIdOf(row)
  }

  /**
   * 打开订单的审批抽屉
   *
   * @param row 订单
   */
  function showApproval(row: SalesOrderResult) {
    approval?.showApproval(row)
  }

  /**
   * 编辑前确认字段权限已就绪并重新读取详情
   *
   * @param row 当前行
   */
  async function handleEdit(row: SalesOrderResult) {
    const scope = tableInit.scopeKey.value

    await page.form.handleOpenEditSheetAfterFetch(
      async () => {
        await ensureFieldPermissionsReady()

        const permissions = loadedPermissions.value

        const detail = await fetchSalesOrderById(row.id)

        return { detail, permissions }
      },
      ({ detail, permissions }) => {
        if (scope === tableInit.scopeKey.value && isEqual(permissions, loadedPermissions.value)) {
          page.form.handleOpenEditSheet(detail)
        }
      },
    )
  }

  /** 提供导入、导出单据和导出数据三个入口，保留勾选顺序和已生效的列表筛选条件 */
  const fileTemplate = useSalesOrderFileTemplate({
    selection: () => page.table.table.getSelectedRowModel().rows.map(row => row.original),
    query: page.table.getAppliedRequestParams,
    summaryOf: row => joinDisplayParts([
      row.orgName,
      visibleBillTypeLabel(row),
      !isFieldHidden(fieldPermissions.value, 'amount') && row.amount != null
        ? String(row.amount)
        : '',
    ]),
    billTypeVisible: () => !isFieldHidden(fieldPermissions.value, 'billType'),
    billTypeLabel: value => billTypeDict.label(value),
  })

  // 普通刷新保留草稿，身份或权限变化时关闭旧详情和预览
  let lastPermissions = loadedPermissions.value

  watch([tableInit.scopeKey, loadedPermissions], ([scope, permissions], [previousScope]) => {
    if (scope !== previousScope || (permissions && lastPermissions && !isEqual(permissions, lastPermissions))) {
      if (page.form.open.value) {
        page.form.handleCloseSheet()
        toast.warning(t('page.sales.order.permissionsChanged'))
      }
      page.form.row.value = null
      operationLog.close()
      page.table.clearRowSelection()
      fileTemplate.exportOpen.value = false
      fileTemplate.datasetExportOpen.value = false
    }
    if (permissions || scope !== previousScope) {
      lastPermissions = permissions
    }
    if (permissions && isFieldHidden(permissions, 'billType')
      && (page.table.searchParams.value.billType || page.table.getAppliedRequestParams().billType)) {
      void page.table.updateSearchParams({ billType: '' })
    }
  })

  /** 表格行操作配置，随语言切换重新生成提示文案 */
  const rowActions = computed(() => createSalesOrderRowActions(t, {
    onOperations: showOperations,
    onEdit: handleEdit,
    onDelete: page.remove.handleOpenDialog,
    onAttachments: (row: SalesOrderResult) => attachments.show({ id: row.id, no: row.billNo }),
    onSubmitApproval: approval
      ? (row: SalesOrderResult) => approval.openSubmit(row)
      : undefined,
    onApproval: approval
      ? (row: SalesOrderResult) => approval.showApproval(row)
      : undefined,
    onRevoke: approval
      ? (row: SalesOrderResult) => approval.revoke.handleOpenDialog(row)
      : undefined,
    approval: approval ?? undefined,
  }))

  return {
    page,
    refresh,
    fileTemplate,
    billTypeDict,
    fieldPermissions,
    fieldPermissionsReady,
    canCreateOrder,
    canImportOrder,
    customFieldDefs,
    operationLog,
    attachments,
    approval,
    approvalCapability,
    rowActions,
  }
}

export type UseSalesOrderPageReturn = ReturnType<typeof useSalesOrderPage>
