import type { LogDataChangeResult, LogDataChangeSearchParams } from '@panova/framework/service/api'
import type { LogRouteFilters } from '../../composables'
import { useServerDataTable } from '@panova/framework/components/data-table'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { TABLE_KEY } from '@panova/framework/constants'
import { fetchLogDataChangeById, fetchLogDataChangePage } from '@panova/framework/service/api'
import { useAuthStore } from '@panova/framework/stores/auth'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { readLogRouteFilters, toLogSearchParams, useLogDetailSheet, useLogRouteFilters, useLogSearch } from '../../composables'
import { toLogTimeRange } from '../../shared'
import { createLogDataChangeRowActions } from '../table/actions'
import { createLogDataChangeColumns } from '../table/columns'

/**
 * 数据变更的查询条件，关联跳转带来的表名和记录 ID 一并带入
 * @param filters 地址栏带来的关联条件，不传时为默认条件
 */
function createSearchParams(filters: LogRouteFilters = {}): LogDataChangeSearchParams {
  return {
    ...toLogSearchParams(filters),
    tableName: filters.tableName ?? '',
    rowId: filters.rowId ?? '',
  }
}

/** 数据变更页：分页查询 + 详情字段对比 */
export function useLogDataChangePage() {
  const { t } = useI18n()

  const { route } = useNavigation()

  /** 当前身份与详情查询权限 */
  const authStore = useAuthStore()

  /** 根据平台或租户身份选择数据变更表格配置 */
  const tableKey = authStore.isPlatformWorkspace ? TABLE_KEY.PLATFORM_LOG_DATA_CHANGE : TABLE_KEY.WORKSPACE_LOG_DATA_CHANGE

  /** 随语言变化更新的数据变更日志列 */
  const columns = computed(() => createLogDataChangeColumns(t))

  /** 页面首次打开时从路由恢复的关联条件 */
  const initialFilters = readLogRouteFilters(route.query)

  /** 数据变更日志的服务器查询与表格状态 */
  const table = useServerDataTable<LogDataChangeResult, LogDataChangeSearchParams>({
    tableKey,
    sortingMode: 'off',
    filteringMode: 'off',
    fetchPage: fetchLogDataChangePage,
    defaultSearchParams: () => createSearchParams(),
    initialSearchParams: createSearchParams(initialFilters),
    columns,

    showIndex: false,
  })

  /** 基础筛选的条件草稿、时间范围和查询、重置方法 */
  const search = useLogSearch({ table, initialFilters, createSearchParams })

  // 页面被缓存后再次通过关联跳转进入时，用新条件覆盖当前查询
  useLogRouteFilters(search.applyRouteFilters)

  /** 数据变更日志详情请求与弹层状态 */
  const inspect = useLogDetailSheet<LogDataChangeResult, LogDataChangeResult>({
    tableKey,
    fetchDetail: fetchLogDataChangeById,
  })

  /** 按详情权限生成的行操作 */
  const rowActions = computed(() => createLogDataChangeRowActions(t, {
    onView: row => inspect.handleOpenSheet(row),
    canView: () => authStore.hasPerm('log:data-change:detail'),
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

export type UseLogDataChangePageReturn = ReturnType<typeof useLogDataChangePage>
