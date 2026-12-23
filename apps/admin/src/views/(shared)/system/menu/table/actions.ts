import type { DataTableRowAction } from '@panova/framework/components/data-table'
import type { CommonStatus } from '@panova/framework/enums'
import type { I18nFn } from '@panova/framework/locales'
import type { SysMenuResult } from '@panova/framework/service/api'
import { Pencil, Plus, Replace, Trash } from '@lucide/vue'
import { createStatusToggleActions } from '@panova/framework/components/data-table'
import { isMenuDirectory, isMenuPage } from '@panova/framework/enums'

/** 菜单与按钮资源行操作需要的权限判断和回调 */
export interface MenuRowActionOptions {
  /** 当前用户的权限判断 */
  hasPerm: (permission: string) => boolean
  /** 打开启停确认，next 为目标状态 */
  onStatusChange: (row: SysMenuResult, next: CommonStatus) => void
  /** 打开编辑表单 */
  onEdit: (row: SysMenuResult) => void
  /** 打开删除确认 */
  onDelete: (row: SysMenuResult) => void
  /** 租户菜单覆写；只有租户侧菜单树传入 */
  override?: {
    /** 当前菜单是否允许本租户覆写 */
    canOverride: (row: SysMenuResult) => boolean
    /** 打开覆写表单 */
    onOverride: (row: SysMenuResult) => void
  }
}

/**
 * 按钮资源表的行操作：编辑、启停、租户覆写、删除，按单项权限隐藏
 * @param t i18n 翻译函数
 * @param options 权限判断与各操作回调
 * @returns 图标态行操作，悬停提示取自 tip
 */
export function createMenuRowActions(
  t: I18nFn,
  options: MenuRowActionOptions,
): DataTableRowAction<SysMenuResult>[] {
  const { hasPerm, onStatusChange, onEdit, onDelete, override } = options

  return [
    {
      key: 'edit',
      tip: t('common.edit'),
      icon: Pencil,
      hidden: () => !hasPerm('sys:menu:update'),
      onClick: onEdit,
    },
    // 无启停权限时仍能在状态列查看状态，这里只隐藏操作
    ...createStatusToggleActions<SysMenuResult>({
      t,
      onChange: onStatusChange,
      hidden: () => !hasPerm('sys:menu:status'),
    }),
    // 租户级显示配置只对本租户已开通的菜单显示，可覆写显示名、图标、排序和可见性
    {
      key: 'override',
      tip: t('page.system.menu.override.action'),
      icon: Replace,
      hidden: row => !override || !override.canOverride(row) || !hasPerm('sys:tenant-menu:override'),
      onClick: row => override?.onOverride(row),
    },
    {
      key: 'delete',
      tip: t('common.delete'),
      icon: Trash,
      destructive: true,
      separator: true,
      hidden: () => !hasPerm('sys:menu:delete'),
      onClick: onDelete,
    },
  ]
}

/** 菜单树行操作需要的权限判断和回调 */
export interface MenuTreeRowActionOptions extends MenuRowActionOptions {
  /** 是否允许维护按钮资源；租户工作区只读 */
  canManageButtons: boolean
  /** 在目录下新增菜单或目录 */
  onCreateChild: (row: SysMenuResult) => void
  /** 在菜单下新增按钮 */
  onCreateButton: (row: SysMenuResult) => void
}

/**
 * 菜单树行操作：目录行显示新增下级、菜单行显示新增按钮，两者互斥只占一个位置，其后接编辑、启停、覆写和删除
 * @param t i18n 翻译函数
 * @param options 权限判断与各操作回调
 * @returns 菜单树行操作
 */
export function createMenuTreeRowActions(
  t: I18nFn,
  options: MenuTreeRowActionOptions,
): DataTableRowAction<SysMenuResult>[] {
  const { hasPerm, onCreateChild, onCreateButton, canManageButtons } = options

  return [
    {
      key: 'createChild',
      label: t('page.system.menu.createChild'),
      icon: Plus,
      hidden: row => !isMenuDirectory(row.type) || !hasPerm('sys:menu:create'),
      onClick: onCreateChild,
    },
    {
      key: 'createButton',
      label: t('page.system.menu.createButton'),
      icon: Plus,
      hidden: row => !isMenuPage(row.type) || !canManageButtons || !hasPerm('sys:menu:create'),
      onClick: onCreateButton,
    },
    ...createMenuRowActions(t, options),
  ]
}
