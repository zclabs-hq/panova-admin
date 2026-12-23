import type { DataTableRowAction } from '@panova/framework/components/data-table'
import type { CommonStatus } from '@panova/framework/enums'
import type { I18nFn } from '@panova/framework/locales'
import type { SysPositionResult } from '@panova/framework/service/api'
import { Pencil, ShieldCheck, Trash } from '@lucide/vue'
import { createStatusToggleActions } from '@panova/framework/components/data-table'
import { useAuthStore } from '@panova/framework/stores/auth'

/** 岗位行操作的回调选项 */
export interface PositionRowActionOptions {
  onEdit: (row: SysPositionResult) => void | Promise<void>
  onAssignRole: (row: SysPositionResult) => void | Promise<void>
  onDelete: (row: SysPositionResult) => void | Promise<void>
  /** 打开状态切换确认，next 为目标状态 */
  onStatusChange: (row: SysPositionResult, next: CommonStatus) => void
}

/**
 * 岗位行内操作：分配角色/编辑/启停/删除，按权限控制显示与隐藏
 * 岗位无独立的状态接口，启停复用更新权限 sys:position:update
 *
 * @param t i18n 翻译函数
 * @param options 各操作的回调选项
 * @returns 岗位行操作配置列表
 */
export function createPositionRowActions(
  t: I18nFn,
  options: PositionRowActionOptions,
): DataTableRowAction<SysPositionResult>[] {
  const authStore = useAuthStore()

  return [
    {
      key: 'assignRole',
      label: t('page.system.position.assignRole'),
      icon: ShieldCheck,
      hidden: () => !authStore.hasPerm('sys:position:role:assign'),
      onClick: row => options.onAssignRole(row),
    },
    // 启停切换：岗位状态复用更新权限，无 sys:position:update 时隐藏
    {
      key: 'edit',
      tip: t('common.edit'),
      icon: Pencil,
      hidden: () => !authStore.hasPerm('sys:position:update'),
      onClick: row => options.onEdit(row),
    },
    ...createStatusToggleActions<SysPositionResult>({
      t,
      onChange: options.onStatusChange,
      hidden: () => !authStore.hasPerm('sys:position:update'),
    }),
    {
      key: 'delete',
      tip: t('common.delete'),
      icon: Trash,
      destructive: true,
      hidden: () => !authStore.hasPerm('sys:position:delete'),
      onClick: row => options.onDelete(row),
    },
  ]
}
