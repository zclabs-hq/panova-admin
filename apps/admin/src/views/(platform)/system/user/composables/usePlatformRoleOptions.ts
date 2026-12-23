import type { SysRoleResult } from '@panova/framework/service/api'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import { COMMON_STATUS } from '@panova/framework/enums'
import { fetchRoleList } from '@panova/framework/service/api'
import { useRaceGuard } from '@panova/utils/composables/useRaceGuard'
import { computed, shallowRef } from 'vue'

/**
 * 平台用户表单使用的启用角色选项
 *
 * @returns 角色原始列表、下拉选项与刷新方法
 */
export function usePlatformRoleOptions() {
  /** 平台当前可分配的角色列表 */
  const roles = shallowRef<SysRoleResult[]>([])

  /** 只让最新角色查询写回选项 */
  const { loading, run } = useRaceGuard()

  /** 角色结果转换后的下拉选项 */
  const options = computed<SelectOption[]>(() =>
    roles.value.map(role => ({
      label: `${role.name} (${role.code})`,
      value: role.id,
      searchText: `${role.name} ${role.code}`,
    })),
  )

  /** 只拉启用状态的平台角色，一次最多 100 条，够表单下拉选择用 */
  async function refresh() {
    await run(async (isStale) => {
      const page = await fetchRoleList({
        pageNo: 1,
        pageSize: 100,
        status: `${COMMON_STATUS.ENABLED}`,
      })

      if (isStale()) {
        return
      }
      roles.value = page.data
    })
  }

  return { roles, options, loading, refresh }
}

export type UsePlatformRoleOptionsReturn = ReturnType<typeof usePlatformRoleOptions>
