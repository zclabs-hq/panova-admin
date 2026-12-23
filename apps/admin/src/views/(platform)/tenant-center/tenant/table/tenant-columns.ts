import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { UseDictReturn } from '@panova/framework/composables/useDict'
import type { I18nFn } from '@panova/framework/locales'
import type { TenantResult } from '@panova/framework/service/api'
import { actionsColumn } from '@panova/framework/components/data-table'
import { formatDate } from '@panova/framework/lib/dayjs'
import { renderDictBadge } from '@panova/framework/lib/dict'
import { toDisplayText } from '@panova/utils/display'
import { h } from 'vue'
import { isTenantArchived } from '../shared'

/**
 * 创建租户列表列：租户名称、全称与编码各自平铺展示，到期提示由页面插槽渲染
 * 负责人、成员数和模块开通数不在分页接口返回中，列表暂不展示，进入详情查看
 *
 * @param t i18n 翻译函数，列头文案取自它
 * @param statusDict 租户状态字典
 * @returns 租户列表表格列配置
 */
export function createTenantColumns(t: I18nFn, statusDict: UseDictReturn): DataTableColumn<TenantResult>[] {
  return [
    {
      header: t('fields.name'),
      accessorKey: 'name',
      size: 200,
      enableHiding: false,
      meta: { align: 'left', headerAlign: 'center', ellipsis: true },
      cell: ({ row }) => h('span', {
        class: ['font-medium', isTenantArchived(row.original) && 'opacity-60'],
      }, row.original.name),
    },
    {
      header: t('fields.fullName'),
      accessorKey: 'fullName',
      size: 220,
      meta: { align: 'left', headerAlign: 'center', ellipsis: true },
      cell: ({ row }) => h('span', {
        class: [isTenantArchived(row.original) && 'opacity-60'],
      }, toDisplayText(row.original.fullName)),
    },
    {
      header: t('fields.code'),
      accessorKey: 'code',
      size: 160,
      meta: { align: 'left', headerAlign: 'center', ellipsis: true },
      cell: ({ row }) => h('span', {
        class: ['font-mono text-muted-foreground', isTenantArchived(row.original) && 'opacity-60'],
      }, row.original.code),
    },
    {
      header: t('common.status'),
      accessorKey: 'status',
      size: 90,
      cell: ({ row }) => renderDictBadge(statusDict, row.original.status),
    },
    {
      header: t('page.system.tenant.planLabel'),
      accessorKey: 'planName',
      size: 140,
      meta: { ellipsis: true },
    },
    {
      header: t('page.system.tenant.expiredAt'),
      accessorKey: 'expiredDate',
      size: 140,
    },
    {
      header: t('common.createdAt'),
      accessorKey: 'createdAt',
      size: 130,
      cell: ({ row }) => formatDate(row.original.createdAt),
    },
    actionsColumn(t, { size: 170 }),
  ]
}
