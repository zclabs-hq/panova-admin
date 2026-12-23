import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { MaybeRefOrGetter } from 'vue'
import { formatTimeZoneOptionLabel, isBrowserTimeZone } from '@panova/framework/lib/time-zone'
import { fetchCurrentUserTimeZoneOptions } from '@panova/framework/service/api'
import { useAuthStore } from '@panova/framework/stores/auth'
import { useQuery } from '@tanstack/vue-query'
import { computed, toValue } from 'vue'
import { useI18n } from 'vue-i18n'

/**
 * 加载当前用户可选时区；语言变化后换查询键，浏览器构造失败的标识不进入列表
 *
 * @param visible 是否显示控件，默认可见；查询还需相应权限
 * @returns 选项、加载状态、失败标记、查询权限和重试方法
 */
export function useTimeZoneOptions(visible: MaybeRefOrGetter<boolean> = true) {
  const { locale } = useI18n()

  /** 当前身份及其时区选项查询权限 */
  const authStore = useAuthStore()

  /** 是否允许读取当前用户可选时区 */
  const canQuery = computed(() => authStore.hasPerm('sys:user:me:time-zone:options'))

  /** 按语言区分的时区选项查询 */
  const query = useQuery({
    queryKey: computed(() => ['time-zone-options', locale.value]),
    queryFn: ({ signal }) => fetchCurrentUserTimeZoneOptions({ signal }),
    enabled: computed(() => toValue(visible) && canQuery.value),
  })

  /** 接口结果转换成选择器选项，并保持服务端顺序 */
  const options = computed<SelectOption<string>[]>(() => (query.data.value ?? [])
    .filter(row => isBrowserTimeZone(row.id))
    .map(row => ({
      value: row.id,
      label: formatTimeZoneOptionLabel(row.id, row.name, row.offset),
      searchText: `${row.id} ${row.name} ${row.offset}`,
    })))

  /**
   * 重新请求时区选项
   *
   * @returns 当前查询的刷新结果
   */
  function reload() {
    return query.refetch()
  }

  return {
    options,
    loading: query.isFetching,
    failed: query.isError,
    canQuery,
    reload,
  }
}
