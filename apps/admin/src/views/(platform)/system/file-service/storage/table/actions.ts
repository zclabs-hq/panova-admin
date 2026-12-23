import type { DataTableRowAction } from '@panova/framework/components/data-table'
import type { CommonStatus } from '@panova/framework/enums'
import type { I18nFn } from '@panova/framework/locales'
import type { FileStorageConfigResult } from '@panova/framework/service/api'
import { Pencil, Star, Trash } from '@lucide/vue'
import { createStatusToggleActions } from '@panova/framework/components/data-table'
import { isEnabled } from '@panova/framework/enums'
import { useAuthStore } from '@panova/framework/stores/auth'

/** 存储配置行操作的回调 */
export interface FileStorageRowActionOptions {
  /** 打开编辑抽屉 */
  onEdit: (row: FileStorageConfigResult) => void | Promise<void>
  /** 打开设为默认确认弹窗 */
  onSetDefault: (row: FileStorageConfigResult) => void
  /** 打开删除确认弹窗 */
  onDelete: (row: FileStorageConfigResult) => void | Promise<void>
  /** 打开状态切换确认，next 为目标状态 */
  onStatusChange: (row: FileStorageConfigResult, next: CommonStatus) => void
}

/**
 * 默认存储不能停用和删除，前端置灰，后端同样拒绝
 *
 * @param row 存储配置
 * @returns 是否为默认存储
 */
function isDefaultStorage(row: FileStorageConfigResult): boolean {
  return row.isDefault === 1
}

/**
 * 设为默认的禁用原因：存储停用或驱动不可用时不能设为默认
 *
 * @param t i18n 翻译函数
 * @param row 当前行
 * @returns 禁用原因，可以设为默认时返回 false
 */
function getSetDefaultDisabledReason(t: I18nFn, row: FileStorageConfigResult): string | false {
  if (!isEnabled(row.status))
    return t('dataTable.disabledReason.enableFirst')
  if (!row.providerAvailable)
    return t('fileStorage.providerUnavailable')
  return false
}

/**
 * 存储配置行内操作：设为默认、启停、编辑、删除
 *
 * @param t i18n 翻译函数
 * @param options 各操作的回调
 * @returns 行操作配置
 */
export function createFileStorageRowActions(
  t: I18nFn,
  options: FileStorageRowActionOptions,
): DataTableRowAction<FileStorageConfigResult>[] {
  const authStore = useAuthStore()

  return [
    {
      key: 'edit',
      tip: t('common.edit'),
      icon: Pencil,
      hidden: () => !authStore.hasPerm('sys:file-storage:update'),
      onClick: row => options.onEdit(row),
    },
    ...createStatusToggleActions<FileStorageConfigResult>({
      t,
      onChange: options.onStatusChange,
      hidden: () => !authStore.hasPerm('sys:file-storage:update'),
      disabled: row => isDefaultStorage(row) && t('dataTable.disabledReason.defaultItem'),
    }),
    {
      key: 'setDefault',
      tip: t('fileStorage.setDefault'),
      icon: Star,
      // 已是默认的行不显示，状态列已标出默认
      hidden: row => !authStore.hasPerm('sys:file-storage:update') || isDefaultStorage(row),
      disabled: row => getSetDefaultDisabledReason(t, row),
      onClick: row => options.onSetDefault(row),
    },
    {
      key: 'delete',
      tip: t('common.delete'),
      icon: Trash,
      destructive: true,
      hidden: () => !authStore.hasPerm('sys:file-storage:delete'),
      disabled: row => isDefaultStorage(row) && t('dataTable.disabledReason.defaultItem'),
      onClick: row => options.onDelete(row),
    },
  ]
}
