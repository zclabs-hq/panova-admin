import type { DataTableRowAction } from '@panova/framework/components/data-table'
import type { I18nFn } from '@panova/framework/locales'
import type { SysDictEntryResult, SysDictResult } from '@panova/framework/service/api'
import { Pencil, Plus, Trash } from '@lucide/vue'
import { isEnabled } from '@panova/framework/enums'
import { useAuthStore } from '@panova/framework/stores/auth'

/** 字典目录行操作的配置 */
export interface DictRowActionOptions {
  /** 当前身份是否允许修改内置字典 */
  canManageBuiltin: boolean
  /** 直接为当前字典新增字典项 */
  onCreateEntry: (row: SysDictResult) => void
  /** 打开字典编辑表单 */
  onEdit: (row: SysDictResult) => void
  /** 打开删除确认弹窗 */
  onDelete: (row: SysDictResult) => void
}

/**
 * 按权限显示字典目录的行操作，平台字典在租户工作区只读，内置字典只允许平台管理员修改
 *
 * @param t i18n 翻译函数
 * @param options 各操作的回调集合
 * @returns 行操作配置列表
 */
export function createDictRowActions(
  t: I18nFn,
  options: DictRowActionOptions,
): DataTableRowAction<SysDictResult>[] {
  const authStore = useAuthStore()

  /**
   * 平台字典由平台统一维护，租户工作区只读；内置字典只允许平台管理员改动
   * @param row 当前字典
   */
  const readonly = (row: SysDictResult) => {
    if (authStore.isTenantWorkspace && row.tenantId == null) {
      return t('dataTable.disabledReason.platformDict')
    }
    return isEnabled(row.builtin) && !options.canManageBuiltin && t('dataTable.disabledReason.builtin')
  }

  return [
    {
      key: 'createEntry',
      label: t('page.system.dict.itemTitle'),
      tip: t('page.system.dict.createEntry'),
      icon: Plus,
      hidden: () => !authStore.hasPerm('sys:dict:item:create'),
      disabled: readonly,
      onClick: row => options.onCreateEntry(row),
    },
    {
      key: 'edit',
      tip: t('common.edit'),
      icon: Pencil,
      hidden: () => !authStore.hasPerm('sys:dict:update'),
      disabled: readonly,
      onClick: row => options.onEdit(row),
    },
    {
      key: 'delete',
      tip: t('common.delete'),
      icon: Trash,
      destructive: true,
      hidden: () => !authStore.hasPerm('sys:dict:delete'),
      disabled: readonly,
      onClick: row => options.onDelete(row),
    },
  ]
}

/** 字典项行操作的配置 */
export interface DictItemRowActionOptions {
  /** 当前身份是否允许修改内置字典项 */
  canManageBuiltin: boolean
  /** 打开字典项编辑表单 */
  onEdit: (row: SysDictEntryResult) => void
  /** 打开删除确认弹窗 */
  onDelete: (row: SysDictEntryResult) => void
}

/**
 * 按权限显示字典项的编辑和删除操作
 * 租户工作区只能查看平台字典项，非平台管理员也不能修改内置字典项
 *
 * @param t i18n 翻译函数
 * @param options 编辑与删除的回调集合
 * @returns 行操作配置列表
 */
export function createDictItemRowActions(
  t: I18nFn,
  options: DictItemRowActionOptions,
): DataTableRowAction<SysDictEntryResult>[] {
  const authStore = useAuthStore()

  /**
   * 字典项归属平台字典时，租户工作区只读；内置项只允许平台管理员改动
   * @param row 当前字典项
   */
  const readonly = (row: SysDictEntryResult) => {
    if (authStore.isTenantWorkspace && row.tenantId == null) {
      return t('dataTable.disabledReason.platformDict')
    }
    return isEnabled(row.builtin) && !options.canManageBuiltin && t('dataTable.disabledReason.builtin')
  }

  return [
    {
      key: 'edit',
      tip: t('common.edit'),
      icon: Pencil,
      hidden: () => !authStore.hasPerm('sys:dict:item:update'),
      disabled: readonly,
      onClick: row => options.onEdit(row),
    },
    {
      key: 'delete',
      tip: t('common.delete'),
      icon: Trash,
      destructive: true,
      hidden: () => !authStore.hasPerm('sys:dict:item:delete'),
      disabled: readonly,
      onClick: row => options.onDelete(row),
    },
  ]
}
