import type { DataTableRowAction } from '@panova/framework/components/data-table'
import type { CommonStatus } from '@panova/framework/enums'
import type { I18nFn } from '@panova/framework/locales'
import type { SysUserRow } from '@panova/framework/service/api'
import { BuildingComplex, KeyRound, LockKeyhole, Pencil, ShieldCheck, Trash } from '@lucide/vue'
import { createStatusToggleActions } from '@panova/framework/components/data-table'
import { useAuthStore } from '@panova/framework/stores/auth'

/** 平台用户行操作的回调 */
export interface UserRowActionOptions {
  /** 打开用户编辑表单 */
  onEdit: (row: SysUserRow) => void | Promise<void>
  /** 打开平台角色分配抽屉 */
  onAssignRoles: (row: SysUserRow) => void | Promise<void>
  /** 打开重置密码确认弹窗 */
  onResetPassword: (row: SysUserRow) => void | Promise<void>
  /** 查看登录失败次数与锁定状态，并解除锁定 */
  onLoginLock: (row: SysUserRow) => void | Promise<void>
  /** 打开删除确认弹窗 */
  onDelete: (row: SysUserRow) => void | Promise<void>
  /** 查看用户所属租户 */
  onViewTenants: (row: SysUserRow) => void | Promise<void>
  /** 打开状态切换确认，next 为目标状态 */
  onStatusChange: (row: SysUserRow, next: CommonStatus) => void
}

/**
 * 平台用户行操作，按内置账号、平台身份与租户归属限制可用动作
 *
 * @param t 国际化函数
 * @param options 各动作的回调，由用户页各业务流程接管
 * @returns 行操作配置列表
 */
export function createUserRowActions(
  t: I18nFn,
  options: UserRowActionOptions,
): DataTableRowAction<SysUserRow>[] {
  const authStore = useAuthStore()

  return [
    {
      key: 'assign-roles',
      label: t('page.system.user.assignRole'),
      icon: ShieldCheck,
      // 平台侧分配的是平台角色，只对平台用户开放
      // 纯租户用户不显示，避免把账号提权为平台用户
      hidden: row => !authStore.hasPerm('sys:role:user:assign') || !row.platformRoleFlag,
      onClick: row => options.onAssignRoles(row),
    },
    {
      key: 'edit',
      tip: t('common.edit'),
      icon: Pencil,
      hidden: () => !authStore.hasPerm('sys:user:update'),
      disabled: row => authStore.isAdminAccount(row.account) && !authStore.isCurrentAdmin && t('dataTable.disabledReason.builtinAdminSelf'),
      onClick: row => options.onEdit(row),
    },
    ...createStatusToggleActions<SysUserRow>({
      t,
      onChange: options.onStatusChange,
      hidden: () => !authStore.hasPerm('sys:user:status'),
      disabled: row => authStore.isAdminAccount(row.account) && t('dataTable.disabledReason.builtinAdmin'),
    }),
    {
      key: 'view-tenants',
      tip: t('page.system.user.viewTenants'),
      icon: BuildingComplex,
      // 只有确实加入了租户的账号才展示；joinedTenantCount 仅平台用户分页返回
      hidden: row => !row.joinedTenantCount,
      onClick: row => options.onViewTenants(row),
    },
    {
      key: 'reset-password',
      tip: t('page.system.user.resetPassword'),
      icon: KeyRound,
      hidden: () => !authStore.hasPerm('sys:user:password:reset'),
      disabled: row => authStore.isAdminAccount(row.account) && !authStore.isCurrentAdmin && t('dataTable.disabledReason.builtinAdminSelf'),
      onClick: row => options.onResetPassword(row),
    },
    {
      key: 'login-lock',
      tip: t('page.system.user.loginLock.action'),
      icon: LockKeyhole,
      hidden: () => !authStore.hasPerm('sys:user:login:unlock'),
      disabled: row => authStore.isAdminAccount(row.account) && !authStore.isCurrentAdmin && t('dataTable.disabledReason.builtinAdminSelf'),
      onClick: row => options.onLoginLock(row),
    },
    {
      key: 'delete',
      tip: t('common.delete'),
      icon: Trash,
      separator: true,
      destructive: true,
      hidden: () => !authStore.hasPerm('sys:user:delete'),
      disabled: row => authStore.isAdminAccount(row.account) && t('dataTable.disabledReason.builtinAdmin'),
      onClick: row => options.onDelete(row),
    },
  ]
}
