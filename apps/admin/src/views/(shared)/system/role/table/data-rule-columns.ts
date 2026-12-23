import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { I18nFn } from '@panova/framework/locales'
import type { RoleDataResourceRow } from '../shared/role-data-rules'

/**
 * 建立资源名称、读写范围和可选底层表名列
 * @param t 当前语言的翻译函数
 * @param options 列展示配置
 * @param options.showTableName 平台管理员是否可查看表名
 */
export function createRoleDataRuleColumns(t: I18nFn, options: { showTableName: boolean }): DataTableColumn<RoleDataResourceRow>[] {
  const columns: DataTableColumn<RoleDataResourceRow>[] = [
    {
      accessorKey: 'label',
      header: t('page.system.role.dataRuleResource'),
      size: 180,
      minSize: 140,
      meta: { align: 'left', headerAlign: 'center', ellipsis: true },
    },
  ]

  if (options.showTableName) {
    columns.push({
      accessorKey: 'tableName',
      header: t('page.system.role.dataRuleTable'),
      size: 140,
      minSize: 112,
      meta: { align: 'left', headerAlign: 'center', ellipsis: true },
    })
  }
  columns.push(
    {
      id: 'read',
      header: t('page.system.role.dataRuleRead'),
      size: 200,
      minSize: 180,
      meta: { align: 'left', headerAlign: 'center' },
    },
    {
      id: 'write',
      header: t('page.system.role.dataRuleWrite'),
      size: 200,
      minSize: 180,
      meta: { align: 'left', headerAlign: 'center' },
    },
  )
  return columns
}
