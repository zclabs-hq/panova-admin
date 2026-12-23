import type { PlatformUserTenantResult, SysUserRow } from '@panova/framework/service/api'
import { fetchPlatformUserTenants } from '@panova/framework/service/api'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useRaceGuard } from '@panova/utils/composables/useRaceGuard'
import { shallowRef } from 'vue'

/**
 * 查看某平台用户所属租户的抽屉流程：打开时按用户拉取其已加入的租户列表
 *
 * @returns 抽屉开关、加载态、当前行、租户列表与打开/关闭方法
 */
export function useUserTenants() {
  /** 用户所属租户抽屉的开关状态 */
  const { state: open, setTrue: showSheet, setFalse: hideSheet } = useBoolean()

  /** 连续打开不同用户时，只允许最后一次请求写回列表 */
  const { loading, run, invalidate } = useRaceGuard()

  /** 当前查看所属租户的用户 */
  const row = shallowRef<Nullable<SysUserRow>>(null)

  /** 该用户拥有的租户列表 */
  const tenants = shallowRef<PlatformUserTenantResult[]>([])

  /**
   * 打开抽屉并加载该用户已加入的租户
   * 快速切换用户时，较早的响应不能覆盖当前用户
   *
   * @param target 要查看的用户行
   */
  async function handleOpenSheet(target: SysUserRow) {
    row.value = target
    tenants.value = []
    showSheet()
    await run(async (isStale) => {
      try {
        const list = await fetchPlatformUserTenants(target.id)

        if (isStale())
          return
        tenants.value = list
      }
      catch (error) {
        if (!isStale())
          toastRequestError(error)
      }
    })
  }

  /** 关闭抽屉并作废尚未返回的租户列表请求 */
  function handleCloseSheet() {
    invalidate()
    hideSheet()
  }

  return {
    open,
    loading,
    row,
    tenants,
    handleOpenSheet,
    handleCloseSheet,
  }
}

export type UseUserTenantsReturn = ReturnType<typeof useUserTenants>
