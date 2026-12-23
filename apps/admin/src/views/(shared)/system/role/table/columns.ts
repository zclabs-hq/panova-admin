import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { UseDictReturn } from '@panova/framework/composables/useDict'
import type { I18nFn } from '@panova/framework/locales'
import type { SysRoleResult } from '@panova/framework/service/api'
import { actionsColumn } from '@panova/framework/components/data-table'
import { renderDictBadge } from '@panova/framework/lib/dict'
import { h } from 'vue'

/**
 * 创建角色列表列；角色名称要并排显示内置标记，由页面插槽渲染，编码单独一列避免撑高行
 *
 * @param t i18n 翻译函数，列头文案取自它
 * @param statusDict 启停状态字典
 * @returns 角色列表表格列配置
 */
export function createRoleColumns(t: I18nFn, statusDict: UseDictReturn): DataTableColumn<SysRoleResult>[] {
  return [
    {
      header: t('common.entity.role'),
      accessorKey: 'name',
      size: 200,
      enableHiding: false,
      meta: { align: 'left', headerAlign: 'center' },
    },
    {
      header: t('fields.code'),
      accessorKey: 'code',
      size: 180,
      meta: { align: 'left', headerAlign: 'center', ellipsis: true },
      cell: ({ row }) => h('span', { class: 'font-mono text-muted-foreground' }, row.original.code),
    },
    {
      header: t('fields.description'),
      accessorKey: 'description',
      size: 360,
      meta: { align: 'left', headerAlign: 'center', ellipsis: true },
    },
    {
      header: t('fields.sort'),
      accessorKey: 'sort',
      size: 80,
    },
    {
      header: t('common.status'),
      accessorKey: 'status',
      size: 90,
      cell: ({ row }) => renderDictBadge(statusDict, row.original.status),
    },
    actionsColumn(t, { size: 150 }),
  ]
}
