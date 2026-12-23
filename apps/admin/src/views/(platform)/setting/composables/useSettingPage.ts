import type { SettingScope } from '@panova/framework/enums'
import type { SettingContextApi, TenantResult } from '@panova/framework/service/api'
import { SETTING_SCOPE } from '@panova/framework/enums'
import { createTenantSettingApi, platformSettingApi } from '@panova/framework/service/api'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed, onMounted, ref } from 'vue'
import { useTenantList } from '@/views/(platform)/tenant-center/tenant'
import { useSettingCenter } from '@/views/(shared)/setting'
import { useSettingAccess } from './useSettingAccess'

/** 组合平台设置页的配置层切换、租户选择、设置读写和字段访问配置 */
export function useSettingPage() {
  /** 当前维护平台默认值或指定租户配置 */
  const contextType = ref<SettingScope>(SETTING_SCOPE.PLATFORM)

  /** 租户层当前选中的目标租户 */
  const selectedTenant = ref<Nullable<TenantResult>>(null)

  /** 按配置层选择平台或租户设置接口 */
  const api = computed<Nullable<SettingContextApi>>(() => {
    if (contextType.value === SETTING_SCOPE.PLATFORM) {
      return platformSettingApi
    }
    return selectedTenant.value
      ? createTenantSettingApi(selectedTenant.value.id)
      : null
  })

  /** 系统设置的加载与保存状态 */
  const center = useSettingCenter({
    contextType,
    api,
  })

  /** 租户选择器的远程搜索状态 */
  const tenantSearch = useTenantList()

  /** 字段访问弹层的开关状态 */
  const {
    state: accessOpen,
    setTrue: showAccess,
    setValue: setAccessOpen,
  } = useBoolean()

  /** 字段访问配置的读取、编辑与保存流程 */
  const access = useSettingAccess({
    open: accessOpen,
    setOpen: setAccessOpen,
    onSaved: center.loadSettings,
  })

  /**
   * 切换配置层后重新读取对应平台或租户设置
   * @param nextContextType 用户准备切换到的配置层
   */
  async function handleContextTypeSelect(nextContextType: SettingScope) {
    if (center.isBusy.value || contextType.value === nextContextType) {
      return
    }
    contextType.value = nextContextType
    await center.loadSettings()
  }

  /**
   * 目标租户变化后重新加载当前租户的设置
   */
  async function handleTenantChange() {
    if (center.isBusy.value) {
      return
    }
    await center.loadSettings()
  }

  /**
   * 空关键词立即重置，避免关闭选择器后仍显示上一次远程结果
   *
   * @param keyword 租户名称或编码关键词
   */
  function handleTenantSearch(keyword: string) {
    if (keyword.length === 0) {
      tenantSearch.resetKeyword()
      return
    }
    tenantSearch.updateKeyword(keyword)
  }

  /**
   * 页面空闲时打开字段访问配置弹层
   */
  function handleOpenAccess() {
    if (!center.isBusy.value) {
      showAccess()
    }
  }

  onMounted(() => {
    void center.loadSettings()
  })

  return {
    center,
    selectedTenant,
    tenantSearch,
    access,
    handleContextTypeSelect,
    handleTenantChange,
    handleTenantSearch,
    handleOpenAccess,
  }
}

export type UseSettingPageReturn = ReturnType<typeof useSettingPage>
