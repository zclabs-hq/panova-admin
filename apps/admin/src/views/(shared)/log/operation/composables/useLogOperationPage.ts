import type { LogOperationDetailResult, LogOperationResult, LogOperationSearchParams } from '@panova/framework/service/api'
import type { LogRouteFilters } from '../../composables'
import { useServerDataTable } from '@panova/framework/components/data-table'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { TABLE_KEY } from '@panova/framework/constants'
import { fetchLogOperationById, fetchLogOperationPage } from '@panova/framework/service/api'
import { useAuthStore } from '@panova/framework/stores/auth'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  readLogRouteFilters,
  toLogSearchParams,
  useLogDetailSheet,
  useLogNavigation,
  useLogRouteFilters,
  useLogSearch,
} from '../../composables'
import { toLogTimeRange } from '../../shared'
import { createLogOperationRowActions } from '../table/actions'
import { createLogOperationColumns } from '../table/columns'

/**
 * 操作日志的查询条件，关联跳转带来的接口日志 ID 一并带入
 * @param filters 地址栏带来的关联条件，不传时为默认条件
 */
function createSearchParams(filters: LogRouteFilters = {}): LogOperationSearchParams {
  return {
    ...toLogSearchParams(filters),
    bizNo: '',
    content: '',
    apiLogId: filters.apiLogId,
  }
}

/** 操作日志页：分页查询 + 详情 + 跳转同一追踪的数据变更 */
export function useLogOperationPage() {
  const { t } = useI18n()

  /** 当前路由，用于读取追踪和接口关联条件 */
  const { route } = useNavigation()

  /** 当前身份以及关联日志入口权限 */
  const authStore = useAuthStore()

  /** 带关联条件跳转其他日志页的导航能力 */
  const { open: openLogPage } = useLogNavigation()

  /** 平台和租户身份各自的操作日志表格配置 */
  const tableKey = authStore.isPlatformWorkspace ? TABLE_KEY.PLATFORM_LOG_OPERATION : TABLE_KEY.WORKSPACE_LOG_OPERATION

  /** 随语言变化更新的操作日志列 */
  const columns = computed(() => createLogOperationColumns(t))

  /** 页面首次打开时从路由恢复的关联条件 */
  const initialFilters = readLogRouteFilters(route.query)

  /** 操作日志的服务器查询和表格状态 */
  const table = useServerDataTable<LogOperationResult, LogOperationSearchParams>({
    tableKey,
    sortingMode: 'off',
    filteringMode: 'off',
    fetchPage: fetchLogOperationPage,
    defaultSearchParams: () => createSearchParams(),
    initialSearchParams: createSearchParams(initialFilters),
    columns,

    showIndex: false,
  })

  /** 基础筛选的条件草稿、时间范围和查询、重置方法 */
  const search = useLogSearch({ table, initialFilters, createSearchParams })

  // 页面被缓存后再次通过关联跳转进入时，用新条件覆盖当前查询
  useLogRouteFilters(search.applyRouteFilters)

  /** 操作日志详情请求与弹层状态 */
  const inspect = useLogDetailSheet<LogOperationResult, LogOperationDetailResult>({
    tableKey,
    fetchDetail: fetchLogOperationById,
  })

  /** 根据详情与关联页面权限生成的行操作 */
  const rowActions = computed(() => createLogOperationRowActions(t, {
    onView: row => inspect.handleOpenSheet(row),
    canView: () => authStore.hasPerm('log:operation:detail'),
  }))

  /** 关联跳转沿用列表已提交的时间范围，不读取未提交的草稿 */
  const appliedRange = computed(() => {
    return toLogTimeRange(table.getAppliedRequestParams().recordedAt)
  })

  /**
   * 携带已提交的时间范围查看同一追踪的数据变更
   * @param traceId 需要关联查询的追踪 ID
   */
  function openRelatedDataChange(traceId: string) {
    void openLogPage('data-change', { traceId, ...appliedRange.value })
  }

  return {
    table,
    ...search,
    appliedRange,
    inspect,
    rowActions,
    openRelatedDataChange,
  }
}

export type UseLogOperationPageReturn = ReturnType<typeof useLogOperationPage>
