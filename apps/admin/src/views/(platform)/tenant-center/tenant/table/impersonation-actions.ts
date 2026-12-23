import type { DataTableRowAction } from '@panova/framework/components/data-table'
import type { I18nFn } from '@panova/framework/locales'
import type { ImpersonationSessionResult } from '@panova/framework/service/api'
import { Ban } from '@lucide/vue'
import { IMPERSONATION_STATUS } from '@panova/framework/enums'
import { useAuthStore } from '@panova/framework/stores/auth'

/** 代入记录行操作的回调 */
export interface ImpersonationRowActionOptions {
  /** 点击强制结束后的回调，由调用方打开确认弹窗 */
  onRevoke: (row: ImpersonationSessionResult) => void
}

/**
 * 代入记录仅允许强制结束进行中的会话，已结束的行和无权限的管理员都看不到该操作
 *
 * @param t 国际化函数
 * @param options 行操作回调
 * @returns 行操作配置列表
 */
export function createImpersonationRowActions(
  t: I18nFn,
  options: ImpersonationRowActionOptions,
): DataTableRowAction<ImpersonationSessionResult>[] {
  const authStore = useAuthStore()

  return [
    {
      key: 'revoke',
      label: t('page.system.tenant.impersonation.revoke'),
      icon: Ban,
      hidden: () => !authStore.hasPerm('platform:impersonate:revoke'),
      disabled: row => row.status !== IMPERSONATION_STATUS.ACTIVE && t('page.system.tenant.impersonation.ended'),
      onClick: row => options.onRevoke(row),
    },
  ]
}
