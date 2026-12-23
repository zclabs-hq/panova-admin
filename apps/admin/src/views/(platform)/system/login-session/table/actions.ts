import type { DataTableRowAction } from '@panova/framework/components/data-table'
import type { I18nFn } from '@panova/framework/locales'
import type { LoginSessionResult } from '@panova/framework/service/api'
import { LogOut } from '@lucide/vue'
import { isLoginSessionActive } from '@panova/framework/enums'
import { useAuthStore } from '@panova/framework/stores/auth'

/** 登录会话行操作的回调 */
export interface LoginSessionRowActionOptions {
  /** 点击撤销后由调用方打开确认弹窗 */
  onRevoke: (row: LoginSessionResult) => void | Promise<void>
}

/**
 * 登录会话行操作：仅撤销一项，无撤销权限时隐藏，非活跃会话置灰
 *
 * @param t 国际化函数
 * @param options 行操作回调
 * @returns 行操作配置列表
 */
export function createLoginSessionRowActions(
  t: I18nFn,
  options: LoginSessionRowActionOptions,
): DataTableRowAction<LoginSessionResult>[] {
  const authStore = useAuthStore()

  return [
    {
      key: 'revoke',
      label: t('page.system.loginSession.revoke'),
      icon: LogOut,
      destructive: true,
      hidden: () => !authStore.hasPerm('sys:login-session:revoke'),
      disabled: row => !isLoginSessionActive(row.status) && t('page.system.loginSession.ended'),
      onClick: row => options.onRevoke(row),
    },
  ]
}
