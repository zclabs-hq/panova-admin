import type { DataScopeType } from '@panova/framework/enums'
import type { TableFilterFieldResult } from '@panova/framework/service/api'
import type { DataScopeSelectOption } from '../shared/data-scope-options'
import { SEARCH_DEBOUNCE_MS } from '@panova/framework/constants'
import { COMMON_STATUS, DATA_SCOPE_TYPE } from '@panova/framework/enums'
import { fetchDeptTree, fetchOrgTree, fetchRoleDataRuleFields, fetchUserPage } from '@panova/framework/service/api'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useRaceGuard } from '@panova/utils/composables/useRaceGuard'
import { flattenNamedTreeOptions } from '@panova/utils/tree'
import { useDebounceFn } from '@vueuse/core'
import { computed, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  canLoadMoreDataScopeUsers,
  DATA_SCOPE_USER_PAGE_SIZE,
  mergeDataScopeSelectOptions,
  toUserSelectOption,
  withUnavailableSelectedOptions,
} from '../shared/data-scope-options'

/**
 * 查询一页启用用户，不修改页面状态，由调用方确认请求仍有效后更新
 *
 * @param pageNo 目标页码
 * @param keyword 远程搜索关键字（账号）
 * @returns 映射后的选项与分页元数据
 */
async function loadUserOptionsPage(
  pageNo: number,
  keyword: string,
): Promise<{ mapped: DataScopeSelectOption[], pageNo: number, totalPages: number }> {
  const trimmed = keyword.trim()

  const page = await fetchUserPage({
    pageNo,
    pageSize: DATA_SCOPE_USER_PAGE_SIZE,
    status: `${COMMON_STATUS.ENABLED}`,
    memberStatus: `${COMMON_STATUS.ENABLED}`,
    ...(trimmed.length > 0
      ? { account: trimmed }
      : {}),
  })

  return {
    mapped: (page.data ?? []).map(toUserSelectOption),
    pageNo: page.pageNo,
    totalPages: page.totalPages,
  }
}

/**
 * 数据范围编辑器：组织/部门/用户选项与授权字段加载
 *
 * @returns 选项加载状态与加载方法
 */
export function useRoleDataScopeOptions() {
  const { t } = useI18n()

  /** 切换范围或搜索时作废较早的对象候选请求 */
  const { loading: objectLoading, run: runObjectLoad, invalidate: invalidateObjectLoad } = useRaceGuard()

  /** 对象候选加载失败的状态与重试操作 */
  const {
    state: objectError,
    setTrue: markObjectError,
    setFalse: clearObjectError,
  } = useBoolean()

  /** 资源授权字段请求的竞态保护 */
  const {
    loading: authorizationLoading,
    run: runAuthorizationLoad,
    invalidate: invalidateAuthorizationLoad,
  } = useRaceGuard()

  /** 授权字段加载失败的状态与重试操作 */
  const {
    state: authorizationError,
    setTrue: markAuthorizationError,
    setFalse: clearAuthorizationError,
  } = useBoolean()

  /** 最近一次成功加载的组织、部门或用户候选 */
  const loadedObjectOptions = shallowRef<DataScopeSelectOption[]>([])

  /** 当前已选 ID，用于补充不可用选项占位 */
  const selectedIds = ref<string[]>([])

  /** 当前资源允许配置的授权筛选字段 */
  const authorizationFields = shallowRef<TableFilterFieldResult[]>([])

  /** 用户候选已加载到的页码 */
  const userPageNo = ref(0)

  /** 用户候选总页数 */
  const userTotalPages = ref(0)

  /** 当前用户候选远程搜索词 */
  const userKeyword = ref('')

  /** 当前候选对象对应的范围类型 */
  const activeObjectType = shallowRef<DataScopeType | null>(null)

  /** 已选对象失效时的占位文字 */
  const unavailableLabel = computed(() => t('page.system.role.dataScopeOptionUnavailable'))

  /** 候选列表与不可用已选项合并后的下拉选项 */
  const objectOptions = computed(() =>
    withUnavailableSelectedOptions(
      loadedObjectOptions.value,
      selectedIds.value,
      unavailableLabel.value,
    ),
  )

  /** 仅用户候选允许按服务端页码继续加载 */
  const canLoadMoreUsers = computed(() =>
    activeObjectType.value === DATA_SCOPE_TYPE.CUSTOM_USER
    && canLoadMoreDataScopeUsers(userPageNo.value, userTotalPages.value),
  )

  /**
   * 同步当前勾选 ID，用于 unavailable 占位
   *
   * @param ids 勾选 ID
   */
  function syncSelectedIds(ids: readonly string[]) {
    selectedIds.value = [...ids]
  }

  /**
   * 将用户分页结果写入状态
   *
   * @param page 拉取结果
   * @param page.mapped 当前页的展示选项
   * @param page.pageNo 当前页码
   * @param page.totalPages 总页数
   * @param replace 为 true 时替换列表，否则追加合并
   */
  function commitUserOptionsPage(
    page: { mapped: DataScopeSelectOption[], pageNo: number, totalPages: number },
    replace: boolean,
  ) {
    loadedObjectOptions.value = replace
      ? page.mapped
      : mergeDataScopeSelectOptions(loadedObjectOptions.value, page.mapped)
    userPageNo.value = page.pageNo
    userTotalPages.value = page.totalPages
  }

  /**
   * 加载组织、部门，或用户第一页
   *
   * @param type 当前范围类型
   * @returns 是否加载成功
   */
  async function loadObjectOptions(type: DataScopeType): Promise<boolean> {
    // 1. 作废旧请求并清空上一种范围的候选和分页状态
    invalidateObjectLoad()
    clearObjectError()
    activeObjectType.value = type
    userKeyword.value = ''
    userPageNo.value = 0
    userTotalPages.value = 0
    loadedObjectOptions.value = []

    // 2. 按范围类型读取组织树、部门树或用户第一页
    const result = await runObjectLoad(async (isStale) => {
      try {
        if (type === DATA_SCOPE_TYPE.CUSTOM_ORG) {
          const options = flattenNamedTreeOptions(await fetchOrgTree())

          if (isStale()) {
            return false
          }

          // 3. 只有当前请求仍有效时才写回候选项
          loadedObjectOptions.value = options
          return true
        }
        if (type === DATA_SCOPE_TYPE.CUSTOM_DEPT) {
          const options = flattenNamedTreeOptions(await fetchDeptTree())

          if (isStale()) {
            return false
          }
          loadedObjectOptions.value = options
          return true
        }
        if (type === DATA_SCOPE_TYPE.CUSTOM_USER) {
          const page = await loadUserOptionsPage(1, '')

          if (isStale()) {
            return false
          }
          commitUserOptionsPage(page, true)
          return true
        }
        loadedObjectOptions.value = []
        return true
      }
      catch (error) {
        if (!isStale()) {
          markObjectError()
          toastRequestError(error)
        }
        return false
      }
    })

    return result === true
  }

  /**
   * 执行 CUSTOM_USER 远程搜索：重置分页并拉第一页
   *
   * @param keyword 搜索关键字
   */
  async function runUserSearch(keyword: string) {
    if (activeObjectType.value !== DATA_SCOPE_TYPE.CUSTOM_USER) {
      return
    }

    // 1. 搜索条件变化后从第一页重新开始，并清掉上次错误
    userKeyword.value = keyword
    userPageNo.value = 0
    userTotalPages.value = 0
    clearObjectError()

    // 2. 查询第一页，仅在请求仍有效时替换用户选项
    await runObjectLoad(async (isStale) => {
      try {
        const page = await loadUserOptionsPage(1, keyword)

        if (isStale()) {
          return
        }
        commitUserOptionsPage(page, true)
      }
      catch (error) {
        if (!isStale()) {
          markObjectError()
          toastRequestError(error)
        }
      }
    })
  }

  // 非空关键字防抖；清空时立即查询并取消待执行的防抖调用，避免再发一次请求
  const debouncedRunUserSearch = useDebounceFn((keyword: string) => {
    void runUserSearch(keyword)
  }, SEARCH_DEBOUNCE_MS)

  /**
   * CUSTOM_USER 远程搜索入口（单一路径）
   *
   * @param keyword 搜索关键字
   */
  function searchObjectOptions(keyword: string) {
    if (keyword.length === 0) {
      debouncedRunUserSearch.cancel()
      void runUserSearch('')
      return
    }
    debouncedRunUserSearch(keyword)
  }

  /** CUSTOM_USER 加载下一页并合并去重 */
  async function loadMoreObjectOptions() {
    if (!canLoadMoreUsers.value || objectLoading.value) {
      return
    }

    const nextPage = userPageNo.value + 1

    clearObjectError()

    await runObjectLoad(async (isStale) => {
      try {
        const page = await loadUserOptionsPage(nextPage, userKeyword.value)

        if (isStale()) {
          return
        }
        commitUserOptionsPage(page, false)
      }
      catch (error) {
        if (!isStale()) {
          markObjectError()
          toastRequestError(error)
        }
      }
    })
  }

  /**
   * 加载资源规则授权筛选字段
   *
   * @param resourceCode 数据资源编码
   * @returns 是否加载成功
   */
  async function loadAuthorizationFields(resourceCode: string): Promise<boolean> {
    clearAuthorizationError()

    const loaded = await runAuthorizationLoad(async (isStale) => {
      try {
        const fields = await fetchRoleDataRuleFields(resourceCode)

        if (isStale()) {
          return false
        }
        authorizationFields.value = fields
        return true
      }
      catch (error) {
        if (!isStale()) {
          markAuthorizationError()
          toastRequestError(error)
        }
        return false
      }
    })

    return loaded === true
  }

  /** 关闭对象选择器时清空候选与分页 */
  function resetObjectOptions() {
    invalidateObjectLoad()
    debouncedRunUserSearch.cancel()
    clearObjectError()
    loadedObjectOptions.value = []
    selectedIds.value = []
    userPageNo.value = 0
    userTotalPages.value = 0
    userKeyword.value = ''
    activeObjectType.value = null
  }

  /** 关闭筛选编辑器时清空字段 */
  function resetAuthorizationFields() {
    invalidateAuthorizationLoad()
    clearAuthorizationError()
    authorizationFields.value = []
  }

  return {
    objectLoading,
    objectError,
    objectOptions,
    canLoadMoreUsers,
    authorizationLoading,
    authorizationError,
    authorizationFields,
    syncSelectedIds,
    loadObjectOptions,
    searchObjectOptions,
    loadMoreObjectOptions,
    loadAuthorizationFields,
    resetObjectOptions,
    resetAuthorizationFields,
  }
}
