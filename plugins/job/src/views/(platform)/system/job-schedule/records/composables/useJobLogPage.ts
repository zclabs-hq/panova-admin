import type { DataTableRowAction } from '@panova/framework/components/data-table'
import type { LocalDateRange } from '@panova/framework/lib/dayjs'
import type { JobClearLogParams, JobLogResult, JobLogSearchParams } from '#/service/api'
import type { JobLogRouteFilters } from '../shared'
import { Ban, FileText } from '@lucide/vue'
import { useServerDataTable } from '@panova/framework/components/data-table'
import { useConfirmAction } from '@panova/framework/composables/table-page'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { useAuthStore } from '@panova/framework/stores/auth'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useViewport } from '@panova/utils/composables/useViewport'
import { computed, onActivated, onDeactivated, onMounted, onScopeDispose, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { JOB_TABLE_KEY } from '#/constants/table-key'
import { JOB_RESULT_CODE } from '#/enums'
import { fetchJobLog, fetchJobLogClear, fetchJobLogKill, fetchJobLogPage, fetchJobLogTail } from '#/service/api'
import { decodeJobLogText } from '../../shared'
import { readJobLogRouteFilters, toJobLogFilterTime } from '../shared'
import { createJobLogColumns } from '../table/columns'
import { useJobLogScope } from './useJobLogScope'

/** 日志续读间隔，沿用原生三秒轮询 */
const LOG_POLL_INTERVAL_MS = 3000

/**
 * 日志页按行续读，每轮返回后再安排下一轮
 */
export function useJobLogPage() {
  const { t } = useI18n()

  /** 当前登录用户的权限 */
  const auth = useAuthStore()

  const { route, replaceTo } = useNavigation()

  /** 缓存页面只接收发往自身路径的筛选条件 */
  const pagePath = route.path

  /** 授权范围读取完成后再提交任务入口携带的条件 */
  let pendingRouteFilters = readJobLogRouteFilters(route.query)

  /** 查询和清理使用同一批现存、历史分组授权 */
  const scope = useJobLogScope()

  /** 触发时间筛选草稿 */
  const timeRange = shallowRef<LocalDateRange>()

  /**
   * 更新尚未提交的时间范围
   * @param value 选择器确认的范围，清空时为 undefined
   */
  function setTimeRange(value?: LocalDateRange) {
    timeRange.value = value
  }

  /** 移动端采用行操作组件的紧凑宽度 */
  const { isMobile } = useViewport()

  /** 执行记录表格列 */
  const columns = computed(() => createJobLogColumns(t, isMobile.value))

  /** 执行记录分页表格 */
  const table = useServerDataTable<JobLogResult, JobLogSearchParams>({
    tableKey: JOB_TABLE_KEY.PLATFORM_JOB_LOG,
    fetchPage: fetchJobLogPage,
    defaultSearchParams: () => ({ jobGroup: scope.defaultGroup.value }),
    enabled: scope.canQuery,
    immediate: false,
    columns,

    showIndex: false,
  })

  /** 当前查看的执行记录 */
  const selected = shallowRef<JobLogResult | null>(null)

  /** 已读取的日志文本 */
  const content = ref('')

  /** 下一次读取的日志行号 */
  const line = ref(1)

  /** 日志抽屉的开关 */
  const { state: open, setTrue: showSheet, setFalse: hideSheet } = useBoolean()

  /** 日志读取状态 */
  const { state: loading, setTrue: startLoading, setFalse: stopLoading } = useBoolean()

  /** 当前日志已经读取完毕 */
  const { state: ended, setTrue: markEnded, setFalse: clearEnded } = useBoolean()

  /** 日志续读失败后展示可重试状态 */
  const { state: readFailed, setTrue: markReadFailed, setFalse: clearReadFailed } = useBoolean()

  /** KeepAlive 离开时暂停，回来后按当前行号续读 */
  const { state: paused, setTrue: markPaused, setFalse: clearPaused } = useBoolean()

  /** 记录清理抽屉的开关 */
  const { state: clearOpen, setTrue: showClearSheet, setFalse: hideClearSheet } = useBoolean()

  /** 清理请求的提交状态 */
  const { state: clearing, setTrue: startClearing, setFalse: stopClearing } = useBoolean()

  let controller: AbortController | null = null
  let timer: ReturnType<typeof setTimeout> | null = null
  let generation = 0
  /**
   * 停止轮询并取消正在进行的请求
   */
  function stopPolling() {
    generation++
    controller?.abort()
    controller = null
    if (timer)
      clearTimeout(timer)
    timer = null
    stopLoading()
  }
  onScopeDispose(stopPolling)
  onDeactivated(() => {
    if (open.value && !ended.value && !readFailed.value)
      markPaused()
    stopPolling()
    scope.cancel()
  })
  onActivated(() => {
    if (!scope.ready.value && !scope.loading.value)
      void loadScope()
    if (paused.value && open.value && selected.value) {
      clearPaused()
      void poll(generation)
    }
  })
  watch(open, (value) => {
    if (!value) {
      stopPolling()
      clearPaused()
    }
  })
  onMounted(() => {
    if (pendingRouteFilters)
      void replaceTo({ path: pagePath })
    void loadScope()
  })

  watch(() => route.fullPath, async () => {
    if (route.path !== pagePath)
      return

    // 缓存页面再次进入时，本次任务覆盖旧的筛选条件
    const filters = readJobLogRouteFilters(route.query)

    if (!filters)
      return
    pendingRouteFilters = filters
    hideSheet()
    timeRange.value = undefined
    await replaceTo({ path: pagePath })
    if (scope.loading.value)
      return
    if (!scope.ready.value)
      await loadScope()
    else
      await applyRouteFilters(filters)
  })

  /** 范围读取成功后才应用有效分组，失败后可在当前页重试 */
  async function loadScope() {
    if (!await scope.load())
      return
    if (pendingRouteFilters) {
      await applyRouteFilters(pendingRouteFilters)
      return
    }
    await table.updateSearchParams({
      jobGroup: queryGroup(),
    })
  }

  /**
   * 用关联任务覆盖旧状态和时间范围，执行器仍限制在服务端授权范围内
   * @param filters 当前任务入口提供的筛选条件
   */
  async function applyRouteFilters(filters: JobLogRouteFilters) {
    pendingRouteFilters = undefined
    timeRange.value = undefined
    await table.updateSearchParams({
      jobGroup: scope.options.value.some(option => option.value === filters.jobGroup)
        ? filters.jobGroup
        : scope.defaultGroup.value,
      jobId: filters.jobId,
      logStatus: undefined,
      filterTime: '',
    })
  }

  /** 当前筛选仍在授权范围内时保留，否则使用新范围的默认组 */
  function queryGroup() {
    const group = table.searchParams.value.jobGroup

    return scope.options.value.some(option => option.value === group)
      ? group
      : scope.defaultGroup.value
  }

  /** 范围失败时重新读取授权；就绪后按已应用条件刷新列表 */
  async function refresh() {
    if (!scope.canQuery.value) {
      await loadScope()
      return
    }
    await table.refresh()
  }

  /**
   * 按执行器和日期范围查询记录
   */
  async function handleSearch() {
    if (!scope.ready.value) {
      if (!await scope.load())
        return
      if (!scope.canQuery.value)
        return
    }
    await table.updateSearchParams({
      ...table.searchParams.value,
      jobGroup: queryGroup(),
      filterTime: toJobLogFilterTime(timeRange.value),
    })
  }

  /**
   * 清空筛选并恢复默认执行器
   */
  async function handleReset() {
    pendingRouteFilters = undefined
    timeRange.value = undefined
    if (!scope.ready.value && !await scope.load())
      return
    await table.reset()
  }

  /**
   * 确认范围后提交记录清理
   * @param value 选定的执行器、任务和清理范围
   */
  async function handleClear(value: JobClearLogParams) {
    if (clearing.value)
      return
    startClearing()
    try {
      await fetchJobLogClear(value)
      hideClearSheet()
      toast.success(t('common.deleteSuccess'))
      await table.refresh()
    }
    finally { stopClearing() }
  }

  /**
   * 按行号读取下一批日志
   * @param version 当前读取轮次，用于丢弃过期结果
   */
  async function poll(version: number) {
    // 1. 确认本轮读取仍有效，从上次结束的行号继续请求日志
    if (!open.value || !selected.value || version !== generation)
      return
    controller = new AbortController()
    startLoading()
    try {
      const result = await fetchJobLogTail(selected.value.id, line.value, { signal: controller.signal })

      if (version !== generation || !open.value)
        return

      // 2. 追加日志并推进下一次行号，避免重复显示同一批内容
      if (result.logContent) {
        content.value += decodeJobLogText(result.logContent)
      }
      line.value = Math.max(line.value, result.toLineNum + 1)
      clearReadFailed()

      // 3. 已读完时停止轮询，否则延迟请求下一批
      if (result.end) {
        markEnded()
      }
      else {
        timer = setTimeout(() => {
          void poll(version)
        }, LOG_POLL_INTERVAL_MS)
      }
    }
    catch {
      if (version === generation && open.value && !controller?.signal.aborted)
        markReadFailed()
    }
    finally {
      if (version === generation) {
        controller = null
        stopLoading()
      }
    }
  }

  /**
   * 先读取记录详情，再从首行开始轮询
   * @param row 要查看的执行记录
   */
  async function handleRead(row: JobLogResult) {
    stopPolling()

    // 读取轮次标识
    const version = generation

    let detail: JobLogResult
    try {
      detail = await fetchJobLog(row.id)
    }
    catch (error) {
      if (version === generation)
        toastRequestError(error)
      return
    }

    if (version !== generation)
      return

    selected.value = detail
    content.value = ''
    line.value = 1
    clearEnded()
    clearReadFailed()
    clearPaused()
    showSheet()
    void poll(generation)
  }

  /** 读取失败后从上次行号重试，保留已显示的日志内容 */
  function retryRead() {
    if (open.value && selected.value && !loading.value && readFailed.value) {
      stopPolling()
      clearReadFailed()
      clearPaused()
      void poll(generation)
    }
  }

  /** 终止执行前的确认流程 */
  const kill = useConfirmAction<JobLogResult>({
    api: row => fetchJobLogKill(row.id),
    message: () => t('page.job.killConfirm'),
    successMessage: () => t('page.job.killAccepted'),
    onSuccess: () => table.refresh(),
  })

  /** 按权限显示的日志操作 */
  const rowActions = computed<DataTableRowAction<JobLogResult>[]>(() => [
    {
      key: 'read',
      tip: t('page.job.readLog'),
      icon: FileText,
      hidden: () => !auth.hasPerm('job:log:read'),
      onClick: handleRead,
    },
    {
      key: 'kill',
      tip: t('page.job.kill'),
      icon: Ban,
      hidden: () => !auth.hasPerm('job:log:kill'),
      disabled: row => (row.triggerCode !== JOB_RESULT_CODE.SUCCESS || row.handleCode > JOB_RESULT_CODE.PENDING) && t('page.job.notRunning'),
      onClick: kill.handleOpenDialog,
    },
  ])

  return {
    table,
    scope,
    groups: scope.groups,
    selected,
    content,
    open,
    handleCloseSheet: hideSheet,
    loading,
    ended,
    readFailed,
    rowActions,
    kill,
    retryRead,
    clearOpen,
    handleOpenClearSheet: showClearSheet,
    handleCloseClearSheet: hideClearSheet,
    clearing,
    timeRange,
    setTimeRange,
    loadScope,
    refresh,
    handleSearch,
    handleReset,
    handleClear,
  }
}

/** 执行记录页面状态供子组件复用 */
export type UseJobLogPageReturn = ReturnType<typeof useJobLogPage>
