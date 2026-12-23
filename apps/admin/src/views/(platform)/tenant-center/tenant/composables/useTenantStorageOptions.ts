import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { MaybeRefOrGetter } from 'vue'
import { fetchFileStorages } from '@panova/framework/service/api'
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'

/** 租户文件存储选项查询的输入 */
interface UseTenantStorageOptionsParams {
  /** 仅在需要展示或编辑租户存储且具备查询权限时拉取 */
  enabled?: MaybeRefOrGetter<boolean>
}

/**
 * 租户文件存储选项；已停用的存储仅在当前已选中时显示，空值表示使用平台默认存储
 *
 * @param params 查询开关配置
 * @returns 存储下拉选项和加载状态
 */
export function useTenantStorageOptions(params?: UseTenantStorageOptionsParams) {
  /** 全部存储及其启用状态 */
  const storages = useQuery({
    queryKey: computed(() => ['tenant', 'file-storages']),
    queryFn: ({ signal }) => fetchFileStorages(signal),
    enabled: params?.enabled,
  })

  /**
   * 列出启用的存储；当前已选但已停用的存储保留显示，并禁止重新选择
   *
   * @param current 当前选中的存储标识
   * @returns 存储下拉选项
   */
  function options(current: string): SelectOption[] {
    return (storages.data.value ?? [])
      .filter(storage => storage.enabled || storage.code === current)
      .map(storage => ({ label: storage.name, value: storage.code, disabled: !storage.enabled }))
  }

  return {
    options,
    loading: computed(() => storages.isFetching.value),
  }
}

export type UseTenantStorageOptionsReturn = ReturnType<typeof useTenantStorageOptions>
