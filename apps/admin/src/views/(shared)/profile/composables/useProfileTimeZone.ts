import { useTimeZoneOptions } from '@panova/framework/composables/useTimeZoneOptions'
import { peekAuthRequestRevision } from '@panova/framework/service/auth-request-revision'
import { useAppStore } from '@panova/framework/stores/app'
import { useAuthStore } from '@panova/framework/stores/auth'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

/**
 * 个人中心的时区保存；选项来自共用查询；选中后立刻提交，成功才切换生效时区
 *
 * @returns 选项、权限、保存状态，以及选择和重试
 */
export function useProfileTimeZone() {
  const { t } = useI18n()

  /** 当前用户偏好的时区及保存方法 */
  const appStore = useAppStore()

  /** 判断是否允许修改个人偏好 */
  const authStore = useAuthStore()

  /** 可用时区列表及其加载状态 */
  const zoneOptions = useTimeZoneOptions()

  /** 时区偏好请求的提交状态 */
  const { state: saving, setTrue: startSaving, setFalse: stopSaving } = useBoolean()

  /** 当前用户是否拥有偏好写入权限 */
  const canSave = computed(() => authStore.hasPerm('sys:user:me:preferences'))

  /**
   * 提交选中的时区；没变化或不允许保存时不发请求
   * 失败时若身份还是提交时的那一个，才提示错误
   *
   * @param value 地区时区标识
   */
  async function handleTimeZoneSelect(value: string) {
    if (value === appStore.settings.timeZone || !canSave.value || saving.value)
      return

    // 保存发起时的登录身份代次
    const identityRevision = peekAuthRequestRevision()

    startSaving()
    try {
      const succeeded = await appStore.saveTimeZone(value)

      if (!succeeded && peekAuthRequestRevision() === identityRevision)
        toast.error(t('http.operationFailed'))
    }
    finally {
      stopSaving()
    }
  }

  return {
    options: zoneOptions.options,
    loading: zoneOptions.loading,
    failed: zoneOptions.failed,
    canQuery: zoneOptions.canQuery,
    canSave,
    saving,
    handleTimeZoneSelect,
    reload: zoneOptions.reload,
  }
}
