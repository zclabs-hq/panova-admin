import type { LogLoginResult, LogLoginSearchParams } from '@panova/framework/service/api'
import type { LogRouteFilters } from '../../composables'
import { useServerDataTable } from '@panova/framework/components/data-table'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { TABLE_KEY } from '@panova/framework/constants'
import { fetchLogLoginPage } from '@panova/framework/service/api'
import { useAuthStore } from '@panova/framework/stores/auth'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { readLogRouteFilters, toLogSearchParams, useLogDetailSheet, useLogRouteFilters, useLogSearch } from '../../composables'
import { toLogTimeRange } from '../../shared'
import { createLogLoginRowActions } from '../table/actions'
import { createLogLoginColumns } from '../table/columns'

/**
 * 登录日志的查询条件
 * @param filters 地址栏带来的关联条件，不传时为默认条件
 */
function createSearchParams(filters: LogRouteFilters = {}): LogLoginSearchParams {
  return {
    ...toLogSearchParams(filters),
    account: '',
    action: undefined,
    result: '',
  }
}

/** 登录日志页：分页查询 + 详情（直接使用列表记录） */
export function useLogLoginPage() {
  const { t } = useI18n()

  const { route } = useNavigation()

  /** 当前身份与详情查看权限 */
  const authStore = useAuthStore()

  /** 平台和租户身份各自的登录日志表格配置 */
  const tableKey = authStore.isPlatformWorkspace ? TABLE_KEY.PLATFORM_LOG_LOGIN : TABLE_KEY.WORKSPACE_LOG_LOGIN

  /** 随语言变化更新的登录日志列 */
  const columns = computed(() => createLogLoginColumns(t))

  /** 页面首次打开时从路由恢复的关联条件 */
  const initialFilters = readLogRouteFilters(route.query)

  /** 登录日志服务器查询与表格状态 */
  const table = useServerDataTable<LogLoginResult, LogLoginSearchParams>({
    tableKey,
    sortingMode: 'off',
    filteringMode: 'off',
    fetchPage: fetchLogLoginPage,
    defaultSearchParams: () => createSearchParams(),
    initialSearchParams: createSearchParams(initialFilters),
    columns,

    showIndex: false,
  })

  /** 基础筛选的条件草稿、时间范围和查询、重置方法 */
  const search = useLogSearch({ table, initialFilters, createSearchParams })

  // 页面被缓存后再次通过关联跳转进入时，用新条件覆盖当前查询
  useLogRouteFilters(search.applyRouteFilters)

  // 登录日志没有独立详情接口，列表记录已包含抽屉所需的内容
  const inspect = useLogDetailSheet<LogLoginResult, LogLoginResult>({ tableKey })

  /** 登录日志的详情行操作 */
  const rowActions = computed(() => createLogLoginRowActions(t, {
    onView: row => inspect.handleOpenSheet(row),
  }))

  /** 关联跳转沿用列表已提交的时间范围，不读取未提交的草稿 */
  const appliedRange = computed(() => {
    return toLogTimeRange(table.getAppliedRequestParams().recordedAt)
  })

  return {
    table,
    ...search,
    appliedRange,
    inspect,
    rowActions,
  }
}

export type UseLogLoginPageReturn = ReturnType<typeof useLogLoginPage>
