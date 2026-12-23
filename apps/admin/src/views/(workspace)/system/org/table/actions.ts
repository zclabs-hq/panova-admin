import type { DataTableRowAction } from '@panova/framework/components/data-table'
import type { I18nFn } from '@panova/framework/locales'
import type { SysDeptTreeResult } from '@panova/framework/service/api'
import { Briefcase, Pencil, Plus, Trash } from '@lucide/vue'

import { useAuthStore } from '@panova/framework/stores/auth'

/** 部门行操作回调选项 */
export interface DeptRowActionOptions {
  onCreateChild: (row: SysDeptTreeResult) => void
  onEdit: (row: SysDeptTreeResult) => void
  onAssignPosition: (row: SysDeptTreeResult) => void
  onDelete: (row: SysDeptTreeResult) => void
}

/**
 * 部门行操作：分配岗位/新增下级/编辑/删除，各操作按权限控制显示与隐藏
 *
 * @param t i18n 翻译函数，分配岗位按钮需要文字标签
 * @param options 各操作的回调选项
 * @returns 部门行操作配置列表
 */
export function createDeptRowActions(
  t: I18nFn,
  options: DeptRowActionOptions,
): DataTableRowAction<SysDeptTreeResult>[] {
  const authStore = useAuthStore()

  return [
    {
      key: 'assign-position',
      label: t('page.system.org.assignDeptPosition'),
      icon: Briefcase,
      hidden: () => !authStore.hasPerm('sys:dept:position:list'),
      onClick: row => options.onAssignPosition(row),
    },
    {
      key: 'create-child',
      tip: t('page.system.org.createDeptChild'),
      icon: Plus,
      hidden: () => !authStore.hasPerm('sys:dept:create'),
      onClick: row => options.onCreateChild(row),
    },
    {
      key: 'edit',
      tip: t('common.edit'),
      icon: Pencil,
      hidden: () => !authStore.hasPerm('sys:dept:update'),
      onClick: row => options.onEdit(row),
    },
    {
      key: 'delete',
      tip: t('common.delete'),
      icon: Trash,
      destructive: true,
      hidden: () => !authStore.hasPerm('sys:dept:delete'),
      onClick: row => options.onDelete(row),
    },
  ]
}
