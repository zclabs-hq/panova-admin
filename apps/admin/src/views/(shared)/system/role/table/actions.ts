import type { DataTableRowAction } from '@panova/framework/components/data-table'
import type { CommonStatus } from '@panova/framework/enums'
import type { I18nFn } from '@panova/framework/locales'
import type { SysRoleResult } from '@panova/framework/service/api'
import { Pencil, ShieldCheck, Trash } from '@lucide/vue'
import { createStatusToggleActions } from '@panova/framework/components/data-table'
import { isEnabled } from '@panova/framework/enums'
import { useAuthStore } from '@panova/framework/stores/auth'

/** 角色列表行操作的配置 */
export interface RoleRowActionOptions {
  /** 打开角色授权抽屉 */
  onGrant: (row: SysRoleResult) => void
  /** 打开角色编辑表单 */
  onEdit: (row: SysRoleResult) => void
  /** 打开启停确认弹窗 */
  onStatusChange: (row: SysRoleResult, next: CommonStatus) => void
  /** 打开删除确认弹窗 */
  onDelete: (row: SysRoleResult) => void
}

/**
 * 角色行操作：授权带文字，编辑、启停和删除只显示图标
 *
 * @param t i18n 翻译函数
 * @param options 各操作的回调集合
 * @returns 行操作配置列表
 */
export function createRoleRowActions(
  t: I18nFn,
  options: RoleRowActionOptions,
): DataTableRowAction<SysRoleResult>[] {
  const authStore = useAuthStore()

  return [
    {
      key: 'grant',
      label: t('page.system.role.grant'),
      icon: ShieldCheck,
      onClick: row => options.onGrant(row),
    },
    {
      key: 'edit',
      tip: t('common.edit'),
      icon: Pencil,
      hidden: () => !authStore.hasPerm('sys:role:update'),
      onClick: row => options.onEdit(row),
    },
    ...createStatusToggleActions<SysRoleResult>({
      t,
      onChange: options.onStatusChange,
      hidden: () => !authStore.hasPerm('sys:role:status'),
    }),
    {
      key: 'delete',
      tip: t('common.delete'),
      icon: Trash,
      destructive: true,
      separator: true,
      hidden: () => !authStore.hasPerm('sys:role:delete'),
      // 内置角色不能删除，置灰保留
      disabled: row => isEnabled(row.builtin) && t('dataTable.disabledReason.builtin'),
      onClick: row => options.onDelete(row),
    },
  ]
}
