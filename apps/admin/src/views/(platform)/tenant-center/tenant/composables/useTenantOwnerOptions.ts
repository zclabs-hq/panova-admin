import type { SysUserRow } from '@panova/framework/service/api'
import { DEFAULT_PAGINATION, SEARCH_DEBOUNCE_MAX_WAIT_MS, SEARCH_DEBOUNCE_MS } from '@panova/framework/constants'
import { COMMON_STATUS } from '@panova/framework/enums'
import { fetchPlatformUserPage } from '@panova/framework/service/api'
import { useRaceGuard } from '@panova/utils/composables/useRaceGuard'
import { watchDebounced } from '@vueuse/core'
import { ref } from 'vue'

/**
 * 开通租户时从已有启用账号中搜索初始管理员
 * 平台后台调用平台用户分页接口，租户用户接口要求先进入租户工作区
 *
 * @returns 候选人列表、搜索与打开抽屉时的重置方法
 */
export function useTenantOwnerOptions() {
  /** 远程搜索关键词；为空时立即查询默认候选账号 */
  const ownerKeyword = ref('')

  /** 当前关键字下的启用账号 */
  const ownerOptions = ref<SysUserRow[]>([])

  /** 已选初始管理员；候选列表刷新后仍要保留 */
  const selectedOwner = ref<Nullable<SysUserRow>>(null)

  /** 只允许最新管理员候选请求回写列表 */
  const { loading: queryingOwner, run, invalidate } = useRaceGuard()

  /**
   * 按账号关键词查询启用用户，供初始管理员选择器使用
   *
   * @param keyword 用户输入的搜索关键字
   */
  async function loadOwnerOptions(keyword = ownerKeyword.value) {
    const value = keyword.trim()

    await run(async (isStale) => {
      const userPage = await fetchPlatformUserPage({
        pageNo: DEFAULT_PAGINATION.PAGE_NO,
        pageSize: 10,
        account: value,
        status: `${COMMON_STATUS.ENABLED}`,
      })

      if (isStale()) {
        return
      }
      ownerOptions.value = userPage.data
    })
  }

  // 停止输入后再查询，避免每输入一个字都请求接口
  watchDebounced(
    ownerKeyword,
    value => void loadOwnerOptions(value),
    { debounce: SEARCH_DEBOUNCE_MS, maxWait: SEARCH_DEBOUNCE_MAX_WAIT_MS },
  )

  /**
   * 更新租户负责人选择器的搜索关键词；为空时立即查询默认候选账号
   *
   * @param keyword 用户输入的搜索关键字
   */
  function handleOwnerSearch(keyword: string) {
    if (keyword.length === 0) {
      ownerKeyword.value = ''
      void loadOwnerOptions('')
      return
    }
    ownerKeyword.value = keyword
  }

  /**
   * 抽屉打开时清空上次候选和选中项；新增模式立即查询默认候选账号
   *
   * @param loadDefault 是否在重置后立即查询默认启用账号
   */
  function resetOwnerOptions(loadDefault: boolean) {
    invalidate()
    ownerKeyword.value = ''
    selectedOwner.value = null
    if (loadDefault) {
      void loadOwnerOptions('')
    }
  }

  return {
    ownerOptions,
    selectedOwner,
    queryingOwner,
    handleOwnerSearch,
    resetOwnerOptions,
  }
}

export type UseTenantOwnerOptionsReturn = ReturnType<typeof useTenantOwnerOptions>
