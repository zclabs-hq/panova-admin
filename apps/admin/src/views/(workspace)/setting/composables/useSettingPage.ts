import type { SettingScope } from '@panova/framework/enums'
import type { SettingContextApi } from '@panova/framework/service/api'
import { SETTING_SCOPE } from '@panova/framework/enums'
import { tenantSelfSettingApi } from '@panova/framework/service/api'
import { useAuthStore } from '@panova/framework/stores/auth'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed, onMounted, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSettingCenter } from '@/views/(shared)/setting'

/** 工作区设置页只读写当前租户的配置；可见设置组由字段访问策略决定 */
export function useSettingPage() {
  const { t } = useI18n()

  const auth = useAuthStore()

  const { state: overviewSelected, setTrue: showOverview, setFalse: showSettings } = useBoolean(true)

  const overview = computed(() => auth.hasPerm('sys:tenant-usage:mine')
    ? {
        category: t('tenantQuota.overviewCategory'),
        label: t('tenantQuota.overviewTitle'),
        active: overviewSelected.value,
      }
    : undefined)

  /** 工作区只维护当前租户的设置层 */
  const contextType = ref<SettingScope>(SETTING_SCOPE.TENANT)

  /** 租户自身设置的读写接口 */
  const api = shallowRef<Nullable<SettingContextApi>>(tenantSelfSettingApi)

  /** 租户系统设置的加载和保存状态 */
  const center = useSettingCenter({
    contextType,
    api,
  })

  onMounted(() => {
    if (auth.hasPerm('sys:tenant-setting:read'))
      void center.loadSettings()
  })

  return {
    center,
    overview,
    showOverview,
    showSettings,
  }
}

export type UseSettingPageReturn = ReturnType<typeof useSettingPage>
