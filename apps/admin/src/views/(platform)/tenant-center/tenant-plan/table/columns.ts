import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { UseDictReturn } from '@panova/framework/composables/useDict'
import type { I18nFn } from '@panova/framework/locales'
import type { TenantPlanResult } from '@panova/framework/service/api'
import { actionsColumn } from '@panova/framework/components/data-table'
import { formatTenantQuota } from '@panova/framework/components/tenant-quota'
import { TENANT_QUOTA_TYPE } from '@panova/framework/enums'
import { renderDictBadge } from '@panova/framework/lib/dict'

/**
 * 套餐列表列，额度列让管理员不打开编辑也能比较套餐
 * @param t 国际化翻译函数
 * @param status 启用状态字典
 */
export function createTenantPlanColumns(t: I18nFn, status: UseDictReturn): DataTableColumn<TenantPlanResult>[] {
  /**
   * 一项额度的显示列
   * @param code 配额编码
   * @param labelKey 列标题
   */
  const quotaColumn = (code: TENANT_QUOTA_TYPE, labelKey: string): DataTableColumn<TenantPlanResult> => ({
    id: code,
    header: t(labelKey),
    size: 120,
    cell: ({ row }) => formatTenantQuota(t, code, row.original.quotas[code] ?? -1),
  })

  return [
    {
      header: t('fields.name'),
      accessorKey: 'name',
      size: 160,
    },
    {
      header: t('fields.code'),
      accessorKey: 'code',
      size: 120,
    },
    quotaColumn(TENANT_QUOTA_TYPE.MEMBER_COUNT, 'tenantQuota.member'),
    quotaColumn(TENANT_QUOTA_TYPE.FILE_STORAGE_BYTES, 'tenantQuota.storage'),
    quotaColumn(TENANT_QUOTA_TYPE.SMS_MONTHLY, 'tenantQuota.sms'),
    quotaColumn(TENANT_QUOTA_TYPE.EMAIL_MONTHLY, 'tenantQuota.email'),
    {
      header: t('tenantPlan.defaultDays'),
      accessorKey: 'defaultDays',
      size: 110,
      cell: ({ row }) => row.original.defaultDays
        ? t('tenantPlan.days', { n: row.original.defaultDays })
        : t('tenantPlan.longTerm'),
    },
    {
      header: t('tenantPlan.graceDays'),
      accessorKey: 'graceDays',
      size: 100,
      cell: ({ row }) => t('tenantPlan.days', { n: row.original.graceDays }),
    },
    {
      header: t('fields.description'),
      accessorKey: 'description',
      size: 220,
      meta: { ellipsis: true },
    },
    {
      header: t('common.status'),
      accessorKey: 'status',
      size: 90,
      cell: ({ row }) => renderDictBadge(status, row.original.status),
    },
    actionsColumn(t),
  ]
}
