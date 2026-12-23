import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { UseDictReturn } from '@panova/framework/composables/useDict'
import type { I18nFn } from '@panova/framework/locales'
import type { JobGroupResult } from '#/service/api'
import { actionsColumn } from '@panova/framework/components/data-table'

/**
 * 执行器列配置，操作列为两个图标留足宽度
 * @param t 当前语言文案
 * @param addressModeDict 执行器地址类型字典
 */
export function createGroupColumns(t: I18nFn, addressModeDict: UseDictReturn): DataTableColumn<JobGroupResult>[] {
  return [
    { accessorKey: 'id', header: 'ID', size: 60 },
    { accessorKey: 'appname', header: 'AppName', size: 150 },
    {
      accessorKey: 'name',
      header: t('page.job.executor'),
      size: 200,
    },
    {
      accessorKey: 'addressType',
      header: t('page.job.addressType'),
      size: 110,
      cell: ({ row }) => addressModeDict.label(row.original.addressType),
    },
    {
      accessorKey: 'addressList',
      header: t('page.job.addresses'),
      size: 320,
      meta: { align: 'left', headerAlign: 'center', ellipsis: true },
    },
    actionsColumn<JobGroupResult>(t, { size: 88, minSize: 88 }),
  ]
}
