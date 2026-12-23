import type { LogExceptionDetailResult, LogExceptionGroupResult, LogExceptionResult, LogExceptionSearchParams } from '@panova/framework/service/api'
import type { LogRouteFilters } from '../../composables'
import type { LogExceptionListMode } from '../shared'
import { useServerDataTable } from '@panova/framework/components/data-table'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { TABLE_KEY } from '@panova/framework/constants'
import {
  fetchLogExceptionById,
  fetchLogExceptionGroupPage,
  fetchLogExceptionPage,
  fetchLogExceptionStack,
} from '@panova/framework/service/api'
import { useAuthStore } from '@panova/framework/stores/auth'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  readLogRouteFilters,
  toLogSearchParams,
  useLogDetailSheet,
  useLogRouteFilters,
  useLogSearch,
  useLogSensitivePane,
  useLogSensitiveQuery,
} from '../../composables'
import { toLogTimeRange } from '../../shared'
import { createExceptionGroupRowId } from '../shared'
import { createLogExceptionGroupRowActions, createLogExceptionRowActions } from '../table/actions'
import { createLogExceptionColumns, createLogExceptionGroupColumns } from '../table/columns'

/**
 * 异常日志的查询条件，关联跳转带来的指纹一并带入
 * @param filters 地址栏带来的关联条件，不传时为默认条件
 */
function createSearchParams(filters: LogRouteFilters = {}): LogExceptionSearchParams {
  return {
    ...toLogSearchParams(filters),
    exceptionType: '',
    exceptionClass: '',
    fingerprint: filters.fingerprint ?? '',
  }
}

/** 异常日志页：分组视图与逐条视图各自分页，详情与堆栈分别加载 */
export function useLogExceptionPage() {
  const { t } = useI18n()

  const { route } = useNavigation()

  /** 检查堆栈与详情读取权限 */
  const authStore = useAuthStore()

  /** 异常分组视图的表格状态键 */
  const groupTableKey = TABLE_KEY.PLATFORM_LOG_EXCEPTION_GROUP

  /** 异常逐条视图的表格状态键 */
  const timeTableKey = TABLE_KEY.PLATFORM_LOG_EXCEPTION

  /** 异常分组视图的列定义 */
  const groupColumns = computed(() => createLogExceptionGroupColumns(t))

  /** 异常逐条视图的列定义 */
  const timeColumns = computed(() => createLogExceptionColumns(t))

  /** 当前用户能否单独读取异常堆栈 */
  const canReadStack = computed(() => authStore.hasPerm('log:exception:stack'))

  /** 首次进入时关联跳转带来的筛选条件 */
  const routeFilters = readLogRouteFilters(route.query)

  // 关联跳转带来的追踪或指纹需要定位具体记录，因此进入逐条视图；普通进入先看分组
  const listMode = ref<LogExceptionListMode>(routeFilters.traceId || routeFilters.fingerprint
    ? 'time'
    : 'group')

  // 两种列表保留各自的分页和列布局，只请求当前可见的列表
  const groupTable = useServerDataTable<LogExceptionGroupResult, LogExceptionSearchParams>({
    tableKey: groupTableKey,
    sortingMode: 'off',
    filteringMode: 'off',
    enabled: computed(() => listMode.value === 'group'),
    fetchPage: fetchLogExceptionGroupPage,
    defaultSearchParams: () => createSearchParams(),
    initialSearchParams: createSearchParams(routeFilters),
    columns: groupColumns,
    rowId: row => createExceptionGroupRowId(row),
    showIndex: false,
  })

  /** 逐条异常记录的独立分页表格 */
  const timeTable = useServerDataTable<LogExceptionResult, LogExceptionSearchParams>({
    tableKey: timeTableKey,
    sortingMode: 'off',
    filteringMode: 'off',
    enabled: computed(() => listMode.value === 'time'),
    fetchPage: fetchLogExceptionPage,
    defaultSearchParams: () => createSearchParams(),
    initialSearchParams: createSearchParams(routeFilters),
    columns: timeColumns,

    showIndex: false,
  })

  /** 当前可见的分组或逐条表格 */
  const activeTable = computed(() => listMode.value === 'group'
    ? groupTable
    : timeTable)

  /**
   * 两种视图应用同一份条件，不可见的表格不发请求
   * @param patch 需要应用的条件
   */
  async function applySearchParams(patch: Partial<LogExceptionSearchParams>) {
    await Promise.all([
      groupTable.updateSearchParams(patch),
      timeTable.updateSearchParams(patch),
    ])
  }

  /** 两种视图一起恢复默认条件，回到分组视图并查询，避免切回时残留旧的追踪或指纹 */
  async function resetTables() {
    await groupTable.reset({ refetch: false })
    await timeTable.reset({ refetch: false })
    listMode.value = 'group'
    await groupTable.refresh()
  }

  // 两种视图共用一份条件草稿，切换视图时不需要搬运条件
  const search = useLogSearch<LogExceptionSearchParams>({
    table: {
      searchParams: computed({
        get: () => activeTable.value.searchParams.value,
        set: (value) => {
          groupTable.searchParams.value = value
          timeTable.searchParams.value = value
        },
      }),
      updateSearchParams: applySearchParams,
      reset: resetTables,
    },
    initialFilters: routeFilters,
    createSearchParams,
  })

  // 页面被缓存后再次通过关联跳转进入时，追踪或指纹需要定位具体记录，因此切到逐条视图
  useLogRouteFilters(async (filters) => {
    if (filters.traceId || filters.fingerprint) {
      listMode.value = 'time'
    }
    await search.applyRouteFilters(filters)
  })

  /** 详情敏感区域的展开状态 */
  const sensitivePane = useLogSensitivePane()

  /** 异常记录详情弹层与按 ID 查询 */
  const inspect = useLogDetailSheet<LogExceptionResult, LogExceptionDetailResult>({
    tableKey: timeTableKey,
    fetchDetail: fetchLogExceptionById,
    onShow: () => sensitivePane.reset(),
    onDispose: () => sensitivePane.reset(),
  })

  // 详情成功、有单独读取权限且用户展开堆栈后，才请求敏感内容
  const stack = useLogSensitiveQuery<LogExceptionDetailResult>({
    tableKey: timeTableKey,
    suffix: 'stack',
    id: computed(() => inspect.id.value),
    enabled: computed(() =>
      inspect.open.value
      && canReadStack.value
      && sensitivePane.requested.value
      && inspect.query.isSuccess.value,
    ),
    fetchDetail: fetchLogExceptionStack,
  })

  // 关闭详情时一并丢弃堆栈缓存，下次打开重新按需加载
  watch(inspect.open, (open) => {
    if (!open) {
      stack.clear()
    }
  })

  /** 关联跳转沿用当前视图已提交的时间范围，不读取未提交的草稿 */
  const appliedRange = computed(() => {
    return toLogTimeRange(activeTable.value.getAppliedRequestParams().recordedAt)
  })

  /** 逐条异常记录的行操作 */
  const timeRowActions = computed(() => createLogExceptionRowActions(t, {
    onView: row => inspect.handleOpenSheet(row),
    canView: () => authStore.hasPerm('log:exception:detail'),
  }))

  /** 异常分组的最近一次详情和全部记录跳转操作 */
  const groupRowActions = computed(() => createLogExceptionGroupRowActions(t, {
    onView: row => inspect.handleOpenByIdSheet(row.latestId ?? ''),
    onRecords: row => openFingerprint(row.fingerprint),
    canView: () => authStore.hasPerm('log:exception:detail'),
  }))

  /**
   * 在当前条件上加上指纹，切到逐条视图查询
   * @param fingerprint 需要定位的异常指纹
   */
  async function openFingerprint(fingerprint: string) {
    listMode.value = 'time'
    search.updateSearchDraft({ fingerprint })
    await search.handleSearch()
  }

  /**
   * 切换视图并按两种视图共用的条件查询
   * @param mode 用户选中的分组或逐条模式
   */
  async function setListMode(mode: string | number) {
    const next: LogExceptionListMode = mode === 'time'
      ? 'time'
      : 'group'

    if (next === listMode.value) {
      return
    }
    listMode.value = next
    await activeTable.value.refresh()
  }

  return {
    listMode,
    groupTable,
    timeTable,
    activeTable,
    ...search,
    appliedRange,
    inspect,
    stack,
    sensitivePane,
    canReadStack,
    timeRowActions,
    groupRowActions,
    setListMode,
    /**
     * 切换展示区域时按当前权限决定是否允许请求敏感内容
     * @param value 用户选中的敏感信息页签
     */
    selectSensitivePane: (value: string | number) => {
      sensitivePane.selectPane(String(value), canReadStack.value)
    },
  }
}

export type UseLogExceptionPageReturn = ReturnType<typeof useLogExceptionPage>
