import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { UseDictReturn } from '@panova/framework/composables/useDict'
import type { I18nFn } from '@panova/framework/locales'
import type { IndexedTableFieldPermissions } from '@panova/framework/mechanisms/field-permission'
import type { TableCustomFieldResult } from '@panova/framework/service/api'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { Component } from 'vue'
import type { SalesOrderResult } from '#/service/api'
import { actionsColumn, createdAtColumn } from '@panova/framework/components/data-table'
import { buildCustomFieldColumns } from '@panova/framework/mechanisms/custom-fields'
import { isFieldHidden } from '@panova/framework/mechanisms/field-permission'
import { OperationLogPeek } from '@panova/framework/mechanisms/operation-log'
import { cn } from '@panova/ui/lib/cn'
import { BADGE_BASE_CLASS } from '@panova/ui/lib/tone'
import { h } from 'vue'
import salesOrderOperationLog from '../operation-log'

/** 订单列定义的配置 */
export interface CreateSalesOrderColumnsOptions {
  /** 单据类型字典 */
  billTypeOptions: SelectOption[]
  /** 订单状态字典 */
  statusDict: UseDictReturn
  /** 打开订单的操作记录抽屉；不传时单据号旁不显示操作记录悬浮卡 */
  onOperations?: (row: SalesOrderResult) => void
  /** 状态列旁展示的审批进度悬浮卡组件（工作流能力可用时传入） */
  ApprovalPeek?: Component
  /** 订单最近一次审批的实例 ID，提交过的在状态旁显示审批进度悬浮卡 */
  instanceIdOf?: (row: SalesOrderResult) => string | undefined
  /** 打开订单的审批抽屉 */
  onApproval?: (row: SalesOrderResult) => void
  /** 当前用户的生效字段权限索引，隐藏列（含 `ext.*` 动态列）不生成列定义 */
  fieldPermissions?: IndexedTableFieldPermissions
  /** 当前租户可见的销售订单自定义字段定义 */
  customFieldDefs?: readonly TableCustomFieldResult[]
  /** 字典读取方法，供自定义字段列格式化字典文案 */
  dict: UseDictReturn
}

/**
 * 销售订单表格列
 *
 * @param t 翻译函数
 * @param options 单据类型选项、状态字典、操作记录和审批入口
 * @returns 列配置
 */
export function createSalesOrderColumns(
  t: I18nFn,
  options: CreateSalesOrderColumnsOptions,
): DataTableColumn<SalesOrderResult>[] {
  const columns: DataTableColumn<SalesOrderResult>[] = [
    {
      header: t('fields.billNo'),
      accessorKey: 'billNo',
      size: 160,
      // 单据号自己截断，不用 ellipsis，否则全文气泡会把悬浮卡按钮再渲染一份
      meta: {
        align: 'left',
        headerAlign: 'center',
      },
      cell: ({ row }) => h('div', { class: 'row min-w-0 gap-tight' }, [
        h('span', { class: 'truncate font-medium' }, row.original.billNo),
        options.onOperations && h(OperationLogPeek, {
          id: row.original.id,
          no: row.original.billNo,
          definition: salesOrderOperationLog,
          creator: row.original.createdByName,
          createdAt: row.original.createdAt,
          onViewAll: () => options.onOperations?.(row.original),
        }),
      ]),
    },
    {
      header: t('fields.billType'),
      accessorKey: 'billType',
      size: 140,
      cell: ({ row }) => {
        const label = options.billTypeOptions.find(item => item.value === row.original.billType)?.label

        return label ?? row.original.billType
      },
    },
    {
      header: t('fields.amount'),
      accessorKey: 'amount',
      size: 120,
      meta: {
        align: 'right',
        headerAlign: 'center',
      },
    },
    {
      header: t('common.status'),
      accessorKey: 'status',
      size: 130,
      meta: {
        align: 'left',
        headerAlign: 'center',
      },
      // 业务状态旁放审批进度悬浮卡，只有提交过审批且具备审批能力时才展示
      cell: ({ row }) => {
        const ApprovalPeek = options.ApprovalPeek

        const instanceId = ApprovalPeek
          ? options.instanceIdOf?.(row.original)
          : undefined

        return h('div', { class: 'row min-w-0 gap-1' }, [
          h('span', {
            class: cn(BADGE_BASE_CLASS, options.statusDict.colorClass(row.original.status)),
          }, options.statusDict.label(row.original.status)),
          instanceId && ApprovalPeek && h(ApprovalPeek, {
            instanceId,
            no: row.original.billNo,
            onViewAll: () => options.onApproval?.(row.original),
          }),
        ])
      },
    },
    ...buildCustomFieldColumns<SalesOrderResult>(options.customFieldDefs ?? [], t, options.dict),
    createdAtColumn(t, { size: 180 }),
    actionsColumn(t, { size: 140 }),
  ]

  return columns.filter((column) => {
    const key = 'accessorKey' in column && typeof column.accessorKey === 'string'
      ? column.accessorKey
      : (typeof column.id === 'string'
          ? column.id
          : undefined)

    if (!key) {
      return true
    }
    if (key === 'billType' || key === 'amount' || key === 'remark') {
      return !isFieldHidden(options.fieldPermissions, key)
    }
    return true
  })
}
