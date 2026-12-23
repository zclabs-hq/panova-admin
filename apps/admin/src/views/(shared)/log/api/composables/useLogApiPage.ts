import type { LogApiDetailResult, LogApiResult, LogApiSearchParams } from '@panova/framework/service/api'
import type { LogRouteFilters } from '../../composables'
import { useServerDataTable } from '@panova/framework/components/data-table'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { TABLE_KEY } from '@panova/framework/constants'
import { fetchLogApiBody, fetchLogApiById, fetchLogApiPage } from '@panova/framework/service/api'
import { useAuthStore } from '@panova/framework/stores/auth'
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  readLogRouteFilters,
  toLogSearchParams,
  useLogDetailSheet,
  useLogNavigation,
  useLogRouteFilters,
  useLogSearch,
  useLogSensitivePane,
  useLogSensitiveQuery,
} from '../../composables'
import { toLogTimeRange } from '../../shared'
import { createLogApiRowActions } from '../table/actions'
import { createLogApiColumns } from '../table/columns'

/**
 * 接口日志的查询条件
 * @param filters 地址栏带来的关联条件，不传时为默认条件
 */
function createSearchParams(filters: LogRouteFilters = {}): LogApiSearchParams {
  return {
    ...toLogSearchParams(filters),
    actionName: '',
    result: '',
  }
}

/** 接口日志页：分页查询 + 详情 + 按需加载请求响应正文 */
export function useLogApiPage() {
  const { t } = useI18n()

  /** 当前路由，用于接收关联日志筛选条件 */
  const { route } = useNavigation()

  /** 当前身份权限，用于控制正文和关联操作入口 */
  const authStore = useAuthStore()

  /** 携带时间与追踪条件跳转其他日志页的能力 */
  const { open: openLogPage } = useLogNavigation()

  /** 接口日志只在平台工作区开放的表格身份 */
  const tableKey = TABLE_KEY.PLATFORM_LOG_API

  /** 随语言变化重新生成的接口日志列 */
  const columns = computed(() => createLogApiColumns(t))

  /** 是否有权请求原始请求与响应正文 */
  const canReadBody = computed(() => authStore.hasPerm('log:api:body'))

  /** 是否有权进入关联操作日志页面 */
  const canOpenOperation = computed(() => authStore.hasPerm('log:operation:page'))

  /** 页面首次打开时从路由恢复的关联条件 */
  const initialFilters = readLogRouteFilters(route.query)

  /** 接口日志的服务器分页和查询状态 */
  const table = useServerDataTable<LogApiResult, LogApiSearchParams>({
    tableKey,
    sortingMode: 'off',
    filteringMode: 'off',
    fetchPage: fetchLogApiPage,
    defaultSearchParams: () => createSearchParams(),
    initialSearchParams: createSearchParams(initialFilters),
    columns,

    showIndex: false,
  })

  /** 基础筛选的条件草稿、时间范围和查询、重置方法 */
  const search = useLogSearch({ table, initialFilters, createSearchParams })

  // 页面被缓存后再次通过关联跳转进入时，用新条件覆盖当前查询
  useLogRouteFilters(search.applyRouteFilters)

  /** 敏感正文页签的启用与复位状态 */
  const sensitivePane = useLogSensitivePane()

  /** 接口日志概要详情请求与弹层状态 */
  const inspect = useLogDetailSheet<LogApiResult, LogApiDetailResult>({
    tableKey,
    fetchDetail: fetchLogApiById,
    onShow: () => sensitivePane.reset(),
    onDispose: () => sensitivePane.reset(),
  })

  // 详情成功、有单独读取权限且用户展开正文后，才请求敏感内容
  const body = useLogSensitiveQuery<LogApiDetailResult>({
    tableKey,
    suffix: 'body',
    id: computed(() => inspect.row.value?.id ?? ''),
    enabled: computed(() =>
      inspect.open.value
      && canReadBody.value
      && sensitivePane.requested.value
      && inspect.query.isSuccess.value,
    ),
    fetchDetail: fetchLogApiBody,
  })

  // 关闭详情时一并丢弃正文缓存，下次打开重新按需加载
  watch(inspect.open, (open) => {
    if (!open) {
      body.clear()
    }
  })

  /** 关联跳转沿用列表已提交的时间范围，不读取未提交的草稿 */
  const appliedRange = computed(() => {
    return toLogTimeRange(table.getAppliedRequestParams().recordedAt)
  })

  /** 按当前权限生成的行操作 */
  const rowActions = computed(() => createLogApiRowActions(t, {
    onView: row => inspect.handleOpenSheet(row),
    canView: () => authStore.hasPerm('log:api:detail'),
  }))

  /**
   * 有权查看操作日志时，按接口日志 ID 和当前时间范围打开关联页面
   * @param apiLogId 作为关联筛选条件的接口日志 UUIDv7
   */
  function openRelatedOperation(apiLogId: string) {
    if (canOpenOperation.value)
      void openLogPage('operation', { apiLogId, ...appliedRange.value })
  }

  return {
    table,
    ...search,
    appliedRange,
    inspect,
    body,
    sensitivePane,
    canReadBody,
    canOpenOperation,
    openRelatedOperation,
    rowActions,
    /**
     * 切换展示区域时按当前权限决定是否允许请求敏感内容
     * @param value 用户选中的详情页签
     */
    selectSensitivePane: (value: string | number) => {
      sensitivePane.selectPane(String(value), canReadBody.value)
    },
  }
}

export type UseLogApiPageReturn = ReturnType<typeof useLogApiPage>
