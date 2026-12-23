import type { DataTableRowAction } from '@panova/framework/components/data-table'
import type { I18nFn } from '@panova/framework/locales'
import type { JobGroupResult } from '#/service/api'
import { Pencil, Trash } from '@lucide/vue'

/** 执行器行操作的配置 */
export interface GroupRowActionOptions {
  /** 当前用户的权限判断 */
  hasPerm: (permission: string) => boolean
  /** 打开编辑表单 */
  onEdit: (row: JobGroupResult) => void
  /** 打开删除确认 */
  onDelete: (row: JobGroupResult) => void
}

/**
 * 执行器行操作按单项权限显示
 *
 * @param t 当前语言文案
 * @param options 权限判断与编辑、删除回调
 * @returns 行操作配置
 */
export function createGroupRowActions(
  t: I18nFn,
  options: GroupRowActionOptions,
): DataTableRowAction<JobGroupResult>[] {
  return [
    {
      key: 'edit',
      tip: t('common.edit'),
      icon: Pencil,
      hidden: () => !options.hasPerm('job:executor:update'),
      onClick: options.onEdit,
    },
    {
      key: 'delete',
      tip: t('common.delete'),
      icon: Trash,
      destructive: true,
      hidden: () => !options.hasPerm('job:executor:delete'),
      onClick: options.onDelete,
    },
  ]
}
