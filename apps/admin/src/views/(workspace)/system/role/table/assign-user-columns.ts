import type { DataTableColumn } from '@panova/framework/components/data-table'
import type { UseDictReturn } from '@panova/framework/composables/useDict'
import type { I18nFn } from '@panova/framework/locales'
import type { RoleAssignedUserResult } from '@panova/framework/service/api'
import { actionsColumn } from '@panova/framework/components/data-table'
import { isRoleUserSourcePosition } from '@panova/framework/enums'
import { renderDictBadge } from '@panova/framework/lib/dict'
import { toDisplayText } from '@panova/utils/display'
import { h } from 'vue'

/** 已分配用户列依赖的外部字典 */
export interface CreateRoleAssignUserColumnsOptions {
  sourceDict: UseDictReturn
}

/**
 * 创建"角色已分配用户"表格列，操作列由页面插槽渲染
 *
 * @param t i18n 翻译函数，列头文案取自它
 * @param options 来源列渲染依赖的绑定来源字典
 * @returns 已分配用户表格列配置
 */
export function createRoleAssignUserColumns(
  t: I18nFn,
  options: CreateRoleAssignUserColumnsOptions,
): DataTableColumn<RoleAssignedUserResult>[] {
  return [
    {
      header: t('fields.account'),
      accessorKey: 'account',
      size: 180,
      meta: {
        ellipsis: true,
        cellClass: 'font-mono',
      },
    },
    {
      header: t('fields.realName'),
      accessorKey: 'realName',
      size: 140,
      meta: {
        ellipsis: true,
        cellClass: 'font-medium',
      },
    },
    {
      header: t('page.system.role.assignUserSourceType'),
      accessorKey: 'sourceType',
      size: 120,
      cell: ({ row }) => renderDictBadge(options.sourceDict, row.original.sourceType),
    },
    {
      header: t('page.system.role.assignUserPositionName'),
      accessorKey: 'positionName',
      size: 180,
      meta: {
        ellipsis: true,
      },
      // 只有岗位来源才展示岗位名，手动绑定的行保持空白
      cell: ({ row }) => isRoleUserSourcePosition(row.original.sourceType)
        ? h('span', { class: 'block truncate' }, toDisplayText(row.original.positionName))
        : null,
    },
    actionsColumn(t, { size: 100 }),
  ]
}
