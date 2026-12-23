import type { DataTableRowAction } from '@panova/framework/components/data-table'
import type { CommonStatus } from '@panova/framework/enums'
import type { I18nFn } from '@panova/framework/locales'
import type { TenantUserRow } from '@panova/framework/service/api'
import { KeyRound, LogIn, UserMinus } from '@lucide/vue'
import { createStatusToggleActions } from '@panova/framework/components/data-table'
import { useAuthStore } from '@panova/framework/stores/auth'

/** 租户成员行操作的回调 */
export interface TenantUserRowActionOptions {
  /** 代入成员登录 */
  onImpersonate: (row: TenantUserRow) => void
  /** 打开重置密码确认弹窗 */
  onResetPassword: (row: TenantUserRow) => void
  /** 打开移出成员确认弹窗 */
  onRemove: (row: TenantUserRow) => void
  /** 打开成员启停确认，next 为目标状态 */
  onStatusChange: (row: TenantUserRow, next: CommonStatus) => void
}

/**
 * 成员操作列：启停、代入登录、重置密码、移出租户；按权限码控制各自操作入口
 * 这里的启停指成员在当前租户中的可用状态，不是账号在整个平台的停用状态
 *
 * @param t 国际化函数
 * @param options 各动作的回调，由成员页签的各业务流程接管
 * @returns 行操作配置列表
 */
export function createTenantUserRowActions(
  t: I18nFn,
  options: TenantUserRowActionOptions,
): DataTableRowAction<TenantUserRow>[] {
  const authStore = useAuthStore()

  return [
    {
      key: 'impersonate',
      label: t('page.system.tenant.impersonate'),
      icon: LogIn,
      hidden: () => !authStore.hasPerm('platform:impersonate:start'),
      onClick: row => options.onImpersonate(row),
    },
    // 成员启停按权限控制，无权限时隐藏
    ...createStatusToggleActions<TenantUserRow>({
      t,
      onChange: options.onStatusChange,
      hidden: () => !authStore.hasPerm('sys:tenant-user:status'),
    }),
    {
      key: 'reset-password',
      tip: t('page.system.tenant.userTable.resetPassword'),
      icon: KeyRound,
      hidden: () => !authStore.hasPerm('sys:tenant-user:password:reset'),
      disabled: row => authStore.isAdminAccount(row.account ?? '') && !authStore.isCurrentAdmin && t('dataTable.disabledReason.builtinAdminSelf'),
      onClick: row => options.onResetPassword(row),
    },
    {
      key: 'remove',
      tip: t('page.system.tenant.userTable.remove'),
      icon: UserMinus,
      destructive: true,
      separator: true,
      hidden: () => !authStore.hasPerm('sys:tenant-user:remove'),
      onClick: row => options.onRemove(row),
    },
  ]
}
