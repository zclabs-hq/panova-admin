import type { DataTableRowAction } from '@panova/framework/components/data-table'
import type { I18nFn } from '@panova/framework/locales'
import type { TenantPlanResult } from '@panova/framework/service/api'
import { Pencil, Trash } from '@lucide/vue'
import { useAuthStore } from '@panova/framework/stores/auth'

/** 套餐列表行操作的回调 */
export interface TenantPlanRowActionOptions {
  /** 打开套餐编辑表单 */
  onEdit: (row: TenantPlanResult) => void | Promise<void>
  /** 打开删除套餐确认弹窗 */
  onDelete: (row: TenantPlanResult) => void
}

/**
 * 套餐列表操作
 * @param t 国际化翻译函数
 * @param options 行操作回调
 * @returns 行操作配置列表
 */
export function createTenantPlanRowActions(
  t: I18nFn,
  options: TenantPlanRowActionOptions,
): DataTableRowAction<TenantPlanResult>[] {
  const auth = useAuthStore()

  return [
    {
      key: 'edit',
      tip: t('common.edit'),
      icon: Pencil,
      hidden: () => !auth.hasPerm('sys:tenant-plan:update'),
      onClick: row => options.onEdit(row),
    },
    {
      key: 'delete',
      tip: t('common.delete'),
      icon: Trash,
      destructive: true,
      hidden: () => !auth.hasPerm('sys:tenant-plan:delete'),
      onClick: row => options.onDelete(row),
    },
  ]
}
