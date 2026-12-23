import type { DataTableRowAction } from '@panova/framework/components/data-table'
import type { I18nFn } from '@panova/framework/locales'
import type { RoleAssignedUserResult } from '@panova/framework/service/api'
import { Trash } from '@lucide/vue'

import { isRoleUserSourceManual } from '@panova/framework/enums'

/** 角色成员行操作的回调选项 */
export interface RoleAssignUserRowActionOptions {
  onUnbind: (row: RoleAssignedUserResult) => void | Promise<void>
}

/**
 * "角色已分配用户"行内解绑操作；
 *
 * @param t i18n 翻译函数
 * @param options 解绑回调选项
 * @returns 行操作配置列表
 */
export function createRoleAssignUserRowActions(
  t: I18nFn,
  options: RoleAssignUserRowActionOptions,
): DataTableRowAction<RoleAssignedUserResult>[] {
  return [
    {
      key: 'unbind',
      tip: t('common.delete'),
      icon: Trash,
      disabled: row => !isRoleUserSourceManual(row.sourceType) && t('page.system.role.inheritedMember'),
      onClick: row => options.onUnbind(row),
    },
  ]
}
