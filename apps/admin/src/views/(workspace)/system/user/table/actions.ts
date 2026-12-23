import type { DataTableRowAction } from '@panova/framework/components/data-table'
import type { CommonStatus } from '@panova/framework/enums'
import type { I18nFn } from '@panova/framework/locales'
import type { SysUserRow } from '@panova/framework/service/api'
import { KeyRound, Pencil, UserMinus } from '@lucide/vue'
import { createStatusToggleActions } from '@panova/framework/components/data-table'
import { useAuthStore } from '@panova/framework/stores/auth'

/** 用户行操作的回调选项 */
export interface UserRowActionOptions {
  onEdit: (row: SysUserRow) => void | Promise<void>
  onResetPassword: (row: SysUserRow) => void | Promise<void>
  onDelete: (row: SysUserRow) => void | Promise<void>
  /** 打开状态切换确认，next 为目标状态 */
  onStatusChange: (row: SysUserRow, next: CommonStatus) => void
}

/**
 * 行内按钮和右键菜单共用同一套权限与内置管理员限制
 *
 * @param t i18n 翻译函数，禁用时返回原因文案
 * @param authStore 当前登录身份，用来判断权限和是否为内置管理员
 */
function createUserActionAccess(t: I18nFn, authStore: ReturnType<typeof useAuthStore>) {
  return {
    hideResetPassword: () => !authStore.hasPerm('sys:user:password:reset'),
    hideStatus: () => !authStore.hasPerm('sys:user:status'),
    hideEdit: () => !authStore.hasPerm('sys:user:update'),
    hideDelete: () => !authStore.hasPerm('sys:user:delete'),
    disableBuiltinAdmin: (row: SysUserRow) =>
      authStore.isAdminAccount(row.account) && t('dataTable.disabledReason.builtinAdmin'),
    disableBuiltinAdminForOthers: (row: SysUserRow) =>
      authStore.isAdminAccount(row.account) && !authStore.isCurrentAdmin && t('dataTable.disabledReason.builtinAdminSelf'),
    // 共享账号的密码属于账号本人，当前租户不能重置
    disableResetPassword: (row: SysUserRow) => {
      if (row.sharedAccountFlag)
        return t('page.system.user.sharedAccountPassword')
      return authStore.isAdminAccount(row.account) && !authStore.isCurrentAdmin && t('dataTable.disabledReason.builtinAdminSelf')
    },
  }
}

/**
 * 用户行内操作包括编辑、启停、重置密码和移出租户，按权限控制显示
 * 内置 admin 只能由本人修改，不能移出；共享账号不能重置密码
 *
 * @param t i18n 翻译函数
 * @param options 各操作的回调选项
 * @returns 按当前权限整理好的用户行内操作
 */
export function createUserRowActions(
  t: I18nFn,
  options: UserRowActionOptions,
): DataTableRowAction<SysUserRow>[] {
  const authStore = useAuthStore()

  const access = createUserActionAccess(t, authStore)

  return [
    {
      key: 'edit',
      tip: t('common.edit'),
      icon: Pencil,
      hidden: access.hideEdit,
      disabled: access.disableBuiltinAdminForOthers,
      onClick: row => options.onEdit(row),
    },
    ...createStatusToggleActions<SysUserRow>({
      t,
      onChange: options.onStatusChange,
      hidden: access.hideStatus,
      disabled: access.disableBuiltinAdmin,
    }),
    {
      key: 'reset-password',
      tip: t('page.system.user.resetPassword'),
      icon: KeyRound,
      hidden: access.hideResetPassword,
      disabled: access.disableResetPassword,
      onClick: row => options.onResetPassword(row),
    },
    {
      key: 'delete',
      tip: t('page.system.user.removeFromTenant'),
      icon: UserMinus,
      separator: true,
      destructive: true,
      hidden: access.hideDelete,
      disabled: access.disableBuiltinAdmin,
      onClick: row => options.onDelete(row),
    },
  ]
}
