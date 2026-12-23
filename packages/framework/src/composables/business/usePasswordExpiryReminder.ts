import { STORAGE_KEY } from '@panova/framework/constants'
import { storage } from '@panova/framework/lib/storage'
import { useAuthStore } from '@panova/framework/stores/auth'
import { toast } from '@panova/ui/lib/toast'
import { watch } from 'vue'
import { useI18n } from 'vue-i18n'

/**
 * 密码临近过期时显示提醒；关闭记录按用户隔离，只在当前标签页会话生效
 * 已过期的强制改密由 `PasswordExpiryGuard` 弹层处理，不在这里
 */
export function usePasswordExpiryReminder() {
  const { t } = useI18n()

  /** 当前用户和密码安全状态 */
  const authStore = useAuthStore()

  /**
   * 密码临近过期且本次会话没有关闭过提醒时，显示常驻提醒
   * @param security 当前用户的密码到期与强制修改状态
   */
  function remindWhenExpiring(security: typeof authStore.passwordSecurity) {
    const userId = authStore.userProfile?.id

    if (!security?.expiring || security.expired || !userId) {
      return
    }

    const dismissedKey = STORAGE_KEY.PASSWORD_EXPIRY_REMINDER_DISMISSED(userId)

    if (storage.session.get(dismissedKey)) {
      return
    }
    toast.warning(t('password.expiringToast', { days: security.daysRemaining ?? 0 }), {
      id: `pwd-expiry-remind:${userId}`,
      position: 'top-right',
      duration: Number.POSITIVE_INFINITY,
      closeButton: true,
      onDismiss: () => storage.session.set(dismissedKey, true),
    })
  }

  watch(() => authStore.passwordSecurity, remindWhenExpiring, { immediate: true })
}
