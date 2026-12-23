import type { MonitorInstanceResult, MonitorOverviewResult, MonitorTrendRange } from '@panova/framework/service/api'
import type { MonitorRequestSample, MonitorTrendPoint } from '../shared'
import { MINUTE_MS } from '@panova/framework/constants'
import { formatDateTime } from '@panova/framework/lib/dayjs'
import { fetchMonitorOverview, fetchMonitorTrends } from '@panova/framework/service/api'
import { isCancel } from '@panova/framework/service/request'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useRaceGuard } from '@panova/utils/composables/useRaceGuard'
import { useDocumentVisibility, useIntervalFn, useTimeoutFn } from '@vueuse/core'
import { computed, onActivated, onBeforeUnmount, onDeactivated, onMounted, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  formatCount,
  formatDecimal,
  getCpuPercent,
  getHeapPercent,
  measureRequests,
  mergeTrendPoints,
  MONITOR_DEFAULT_POLL_SECONDS,
  MONITOR_DEFAULT_TREND_RANGE,
  MONITOR_FOLLOW_UP_DELAY,
  MONITOR_MISSING_METRIC,
  MONITOR_TREND_CAPACITY,
  sortInstancesBySeverity,
  splitUptime,
  toMetric,
  toTrendPoint,
} from '../shared'

/** 启动时间只显示到月日，放得进标题栏和实例栏 */
const STARTED_AT_FORMAT = 'MM-DD HH:mm:ss'

/** 从服务端刷新历史采样点的间隔 */
const HISTORY_REFRESH_INTERVAL_MS = MINUTE_MS

/**
 * 从历史趋势缓存键 `${instanceId}:${range}` 中提取实例标识，兼容本身包含冒号的实例标识
 * @param key 历史趋势缓存键
 */
function parseInstanceFromHistoryKey(key: string): string {
  const separator = key.lastIndexOf(':')

  return separator > 0
    ? key.slice(0, separator)
    : key
}

/** 轮询系统监控概览并积累趋势，页面离开或浏览器标签页隐藏时暂停 */
export function useMonitorOverview() {
  const { t } = useI18n()

  /** 最近一次成功读取的概览 */
  const overview = shallowRef<MonitorOverviewResult | null>(null)

  /** 用户选中的实例；未选择时显示处理请求的实例 */
  const selectedInstanceId = shallowRef('')

  /** 用户选择的刷新间隔，单位秒 */
  const pollSeconds = shallowRef(MONITOR_DEFAULT_POLL_SECONDS)

  /** 用户选择的历史趋势时间范围 */
  const trendRange = shallowRef<MonitorTrendRange>(MONITOR_DEFAULT_TREND_RANGE)

  /** 各实例最近一次计算出的每秒请求数 */
  const requestRates = shallowRef<Record<string, number>>({})

  /** 各实例实时轮询积累的趋势点，用于衔接最新一分钟的采样 */
  const trends = shallowRef<Record<string, MonitorTrendPoint[]>>({})

  /** 各实例从服务端读取的历史采样点，键为 `${instanceId}:${range}` */
  const historyTrends = shallowRef<Record<string, MonitorTrendPoint[]>>({})

  /** 各实例上一次的累计值和采集时间，用相邻快照的差值计算速率和平均耗时 */
  const requestSamples = new Map<string, MonitorRequestSample>()

  /** 每个实例、每个时间范围上次读取历史趋势的时间 */
  const historySyncedAt = new Map<string, number>()

  /** 当前进行中的概览请求控制器 */
  let overviewController: Nullable<AbortController> = null

  /** 当前进行中的历史趋势请求控制器 */
  let trendController: Nullable<AbortController> = null

  /** 最近一次读取是否失败；失败时保留上一次结果，避免临时读取失败清空页面 */
  const { state: hasError, setTrue: markError, setFalse: clearError } = useBoolean()

  /** 概览读取状态和过期响应保护 */
  const { loading, run, invalidate } = useRaceGuard()

  /** 历史趋势读取状态和过期响应保护 */
  const { loading: trendLoading, run: runTrend, invalidate: invalidateTrend } = useRaceGuard()

  /** 监控页是否处于前台路由 */
  const { state: routeActive, setTrue: markRouteActive, setFalse: markRouteInactive } = useBoolean()

  /** 浏览器标签页可见状态 */
  const visibility = useDocumentVisibility()

  /** 全部在线实例，有问题的排在前面 */
  const instances = computed(() => sortInstancesBySeverity(overview.value?.instances ?? []))

  /** 当前展示的实例，选中的实例离线后回到处理请求的实例 */
  const currentInstance = computed<MonitorInstanceResult | null>(() => {
    const online = instances.value

    return online.find(instance => instance.instanceId === selectedInstanceId.value)
      ?? online.find(instance => instance.instanceId === overview.value?.currentInstanceId)
      ?? online[0]
      ?? null
  })

  /** 当前实例合并历史与实时轮询后的趋势点 */
  const currentTrend = computed(() => {
    const instanceId = currentInstance.value?.instanceId

    if (!instanceId)
      return []

    const history = historyTrends.value[`${instanceId}:${trendRange.value}`] ?? []

    const live = trends.value[instanceId] ?? []

    return mergeTrendPoints(history, live, trendRange.value)
  })

  /** 当前实例的每秒请求数，首次采样时没有差值 */
  const currentRequestRate = computed(() => {
    const instanceId = currentInstance.value?.instanceId

    return instanceId
      ? requestRates.value[instanceId] ?? null
      : null
  })

  /**
   * 把运行秒数换成易读文字，只保留最大的两级单位
   * @param seconds 已运行秒数
   */
  function formatUptime(seconds: number | null) {
    if (seconds === null)
      return MONITOR_MISSING_METRIC

    const parts = splitUptime(seconds)

    if (parts.days > 0)
      return t('page.system.monitor.uptimeDays', parts)

    return parts.hours > 0
      ? t('page.system.monitor.uptimeHours', parts)
      : t('page.system.monitor.uptimeMinutes', parts)
  }

  /** 当前实例的运行信息 */
  const runtimeRows = computed(() => {
    const instance = currentInstance.value

    if (!instance)
      return []

    return [
      {
        key: 'uptime',
        label: t('page.system.monitor.uptime'),
        value: formatUptime(toMetric(instance.runtime.uptimeSeconds)),
      },
      {
        key: 'startedAt',
        label: t('page.system.monitor.startedAt'),
        value: formatDateTime(instance.runtime.startedAt, STARTED_AT_FORMAT),
      },
      {
        key: 'javaVersion',
        label: t('page.system.monitor.javaVersion'),
        value: instance.runtime.javaVersion,
      },
      {
        key: 'os',
        label: t('page.system.monitor.os'),
        value: `${instance.runtime.osName} ${instance.runtime.osArch}`,
      },
      {
        key: 'cpu',
        label: t('page.system.monitor.cpuBrief'),
        value: t('page.system.monitor.cpuSummary', {
          cores: formatCount(instance.cpu.cores),
          load: formatDecimal(instance.cpu.loadAverage),
        }),
      },
    ]
  })

  /**
   * 用本次快照更新速率和趋势，未产生新快照的实例沿用上一次结果，已离线的实例不再保留
   * @param snapshots 本次返回的实例快照
   */
  function updateTrends(snapshots: MonitorInstanceResult[]) {
    const rates: Record<string, number> = {}

    const nextTrends: Record<string, MonitorTrendPoint[]> = {}

    for (const instance of snapshots) {
      const { instanceId } = instance

      const history = trends.value[instanceId] ?? []

      const capturedAt = new Date(instance.capturedAt).getTime()

      const previous = requestSamples.get(instanceId)

      const previousRate = requestRates.value[instanceId]

      // 1. 其他实例的快照写入有延迟，重复或更旧的快照沿用上次速率和趋势
      if (previous && capturedAt <= previous.capturedAt) {
        nextTrends[instanceId] = history

        if (previousRate !== undefined)
          rates[instanceId] = previousRate

        continue
      }

      // 2. 用累计请求数和耗时的差值计算新快照的请求速率与平均耗时
      const count = toMetric(instance.http.requestCount)

      const totalTimeMs = toMetric(instance.http.totalTimeMs)

      const measured = measureRequests(previous, count, totalTimeMs, capturedAt)

      if (measured.requestRate !== null)
        rates[instanceId] = measured.requestRate

      if (count !== null && totalTimeMs !== null)
        requestSamples.set(instanceId, { count, totalTimeMs, capturedAt })

      // 3. 追加趋势点，按容量上限保留最近的采样
      nextTrends[instanceId] = [
        ...history,
        {
          capturedAt,
          cpu: getCpuPercent(instance),
          heap: getHeapPercent(instance),
          ...measured,
        },
      ].slice(-MONITOR_TREND_CAPACITY)
    }

    // 4. 删除离线实例的采样基准与历史缓存，再统一更新当前速率和趋势
    const onlineIds = new Set(snapshots.map(instance => instance.instanceId))

    for (const instanceId of requestSamples.keys()) {
      if (!onlineIds.has(instanceId))
        requestSamples.delete(instanceId)
    }

    for (const key of historySyncedAt.keys()) {
      if (!onlineIds.has(parseInstanceFromHistoryKey(key)))
        historySyncedAt.delete(key)
    }

    const nextHistoryTrends: Record<string, MonitorTrendPoint[]> = {}

    let historyChanged = false

    for (const [key, points] of Object.entries(historyTrends.value)) {
      if (onlineIds.has(parseInstanceFromHistoryKey(key))) {
        nextHistoryTrends[key] = points
      }
      else {
        historyChanged = true
      }
    }

    if (historyChanged)
      historyTrends.value = nextHistoryTrends

    requestRates.value = rates
    trends.value = nextTrends
  }

  /**
   * 从后端拉取指定实例在所选时间窗口内的历史趋势采样点，失败时回退到实时轮询点
   * @param instanceId 实例标识
   * @param range 时间范围
   */
  async function loadTrends(instanceId: string, range: MonitorTrendRange) {
    trendController?.abort()

    const controller = new AbortController()

    trendController = controller
    await runTrend(async (isStale) => {
      try {
        const result = await fetchMonitorTrends({ instanceId, range }, { signal: controller.signal })

        if (isStale())
          return

        const key = `${instanceId}:${range}`

        historyTrends.value = {
          ...historyTrends.value,
          [key]: result.points.map(toTrendPoint),
        }
        historySyncedAt.set(key, Date.now())
      }
      catch {
        // 历史趋势接口偶发失败时不覆盖已有数据，页面继续展示实时轮询点
      }
      finally {
        if (trendController === controller)
          trendController = null
      }
    })
  }

  /** 读取一次概览 */
  async function refresh() {
    overviewController?.abort()

    const controller = new AbortController()

    overviewController = controller
    await run(async (isStale) => {
      try {
        const result = await fetchMonitorOverview({ signal: controller.signal })

        if (isStale())
          return

        const previousInstanceId = currentInstance.value?.instanceId

        updateTrends(result.instances)
        overview.value = result
        clearError()

        const activeInstanceId = currentInstance.value?.instanceId

        // 查看同一实例时也定期补读历史数据，因为页面只保留最近的实时采样
        if (
          activeInstanceId
          && activeInstanceId === previousInstanceId
          && routeActive.value
          && visibility.value === 'visible'
          && !trendLoading.value
        ) {
          const key = `${activeInstanceId}:${trendRange.value}`

          const lastSynced = historySyncedAt.get(key) ?? 0

          if (Date.now() - lastSynced >= HISTORY_REFRESH_INTERVAL_MS)
            void loadTrends(activeInstanceId, trendRange.value)
        }
      }
      catch (error) {
        if (!isStale() && !isCancel(error))
          markError()
      }
      finally {
        if (overviewController === controller)
          overviewController = null
      }
    })
  }

  /** 定时读取，间隔变化后按新间隔重新计时 */
  const polling = useIntervalFn(() => {
    if (!loading.value)
      void refresh()
  }, () => pollSeconds.value * 1000, { immediate: false })

  /** 打开页面后的一次补查 */
  const followUp = useTimeoutFn(() => {
    // 首次读取较慢时顺延补查，避免反复取消仍在采集的快照
    if (loading.value)
      followUp.start()
    else
      void refresh()
  }, MONITOR_FOLLOW_UP_DELAY, { immediate: false })

  /**
   * 选择要查看的实例
   * @param instanceId 实例标识
   */
  function selectInstance(instanceId: string) {
    selectedInstanceId.value = instanceId
  }

  /**
   * 选择刷新间隔
   * @param seconds 刷新间隔，单位秒
   */
  function selectPollSeconds(seconds: number) {
    pollSeconds.value = seconds
  }

  /**
   * 切换趋势图时间范围
   * @param range 时间范围
   */
  function selectTrendRange(range: MonitorTrendRange) {
    trendRange.value = range
  }

  /** 暂停轮询并作废未完成的概览与趋势请求，避免后台响应回写 */
  function pauseMonitoring() {
    followUp.stop()
    polling.pause()
    overviewController?.abort()
    overviewController = null
    trendController?.abort()
    trendController = null
    invalidate()
    invalidateTrend()
  }

  onMounted(markRouteActive)
  onActivated(markRouteActive)
  onDeactivated(() => {
    markRouteInactive()
    pauseMonitoring()
  })
  onBeforeUnmount(() => {
    markRouteInactive()
    pauseMonitoring()
  })

  watch(() => routeActive.value && visibility.value === 'visible', (shouldPoll) => {
    if (shouldPoll) {
      void refresh()
      followUp.start()
      polling.resume()
      return
    }

    pauseMonitoring()
  })

  watch(
    [
      () => routeActive.value && visibility.value === 'visible',
      () => currentInstance.value?.instanceId,
      trendRange,
    ],
    ([active, instanceId, range]) => {
      if (active && instanceId)
        void loadTrends(instanceId, range)
    },
  )

  return {
    overview,
    instances,
    currentInstance,
    currentTrend,
    currentRequestRate,
    requestRates,
    runtimeRows,
    pollSeconds,
    trendRange,
    trendLoading,
    loading,
    hasError,
    formatUptime,
    selectInstance,
    selectPollSeconds,
    selectTrendRange,
    refresh,
  }
}

/** 监控页各组件共用的状态 */
export type UseMonitorOverviewReturn = ReturnType<typeof useMonitorOverview>
