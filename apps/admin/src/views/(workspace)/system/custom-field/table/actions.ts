import type { DataTableRowAction } from '@panova/framework/components/data-table'
import type { CommonStatus } from '@panova/framework/enums'
import type { I18nFn } from '@panova/framework/locales'
import type { SysCustomFieldDefResult } from '@panova/framework/service/api'
import { Pencil, Trash } from '@lucide/vue'
import { createStatusToggleActions } from '@panova/framework/components/data-table'
import { useAuthStore } from '@panova/framework/stores/auth'

/** 自定义字段行操作的回调选项 */
export interface CustomFieldRowActionOptions {
  onEdit: (row: SysCustomFieldDefResult) => void | Promise<void>
  onDelete: (row: SysCustomFieldDefResult) => void | Promise<void>
  /** 打开状态切换确认，next 为目标状态 */
  onStatusChange: (row: SysCustomFieldDefResult, next: CommonStatus) => void
}

/**
 * 自定义字段行内操作：编辑、启停与删除，按对应权限码控制显隐
 *
 * @param t 翻译函数
 * @param options 行操作回调
 * @returns 行操作配置列表
 */
export function createCustomFieldRowActions(
  t: I18nFn,
  options: CustomFieldRowActionOptions,
): DataTableRowAction<SysCustomFieldDefResult>[] {
  const authStore = useAuthStore()

  /**
   * 启停或删除已受控字段时，后端同时校验角色字段授权权限
   *
   * @param row 目标自定义字段定义
   */
  const controlledDisabledReason = (row: SysCustomFieldDefResult) =>
    row.permissionControlled && !authStore.hasPerm('sys:role:field-rule:save')
      ? t('page.system.customField.permissionControlledManageNoPerm')
      : false

  return [
    {
      key: 'edit',
      tip: t('common.edit'),
      icon: Pencil,
      hidden: () => !authStore.hasPerm('sys:custom-field:update'),
      onClick: row => options.onEdit(row),
    },
    ...createStatusToggleActions<SysCustomFieldDefResult>({
      t,
      onChange: options.onStatusChange,
      hidden: () => !authStore.hasPerm('sys:custom-field:status'),
      disabled: controlledDisabledReason,
    }),
    {
      key: 'delete',
      tip: t('common.delete'),
      icon: Trash,
      destructive: true,
      separator: true,
      hidden: () => !authStore.hasPerm('sys:custom-field:delete'),
      disabled: controlledDisabledReason,
      onClick: row => options.onDelete(row),
    },
  ]
}
