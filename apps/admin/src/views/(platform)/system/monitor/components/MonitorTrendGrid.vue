<script setup lang="ts">
import type { MonitorInstanceResult, MonitorTrendRange } from '@panova/framework/service/api'
import type { MonitorTrendPoint, MonitorTrendTilePoint } from '../shared'
import { LoaderCircle } from '@lucide/vue'
import { formatDateTime } from '@panova/framework/lib/dayjs'
import { SegmentedButtonGroup } from '@panova/ui/components/ui-ext/segmented-button-group'
import { clamp } from 'es-toolkit'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  formatBytes,
  formatCount,
  formatPercent,
  formatRate,
  getCpuPercent,
  getHeapPercent,
  getTrendCeiling,
  MONITOR_TREND_RANGES,
  ratioToPercent,
  toMetric,
} from '../shared'
import MonitorTrendTile from './MonitorTrendTile.vue'

// CPU、堆内存、请求数和平均耗时四张趋势卡及时间范围切换
defineOptions({ name: 'MonitorTrendGrid' })

const props = defineProps<{
  /** 当前展示的实例 */
  instance: MonitorInstanceResult
  /** 当前实例的趋势点 */
  trend: MonitorTrendPoint[]
  /** 当前实例的每秒请求数，首次采样时为空 */
  requestRate: number | null
  /** 当前趋势时间范围 */
  range: MonitorTrendRange
  /** 历史趋势是否正在加载 */
  loading: boolean
}>()

const emit = defineEmits<{
  /** 切换趋势时间范围 */
  'update:range': [range: MonitorTrendRange]
}>()

const { t } = useI18n()

/** 百分比指标的纵轴上限不超过 100% */
const PERCENT_CEILING = 100

/** 百分比指标的纵轴上限至少 10%，低负载时零点几的抖动不会被放大成满屏起伏 */
const PERCENT_MIN_CEILING = 10

/** 1 小时与 6 小时窗口的趋势点提示时间格式 */
const POINT_TIME_FORMAT = 'HH:mm:ss'

/** 24 小时窗口可能跨天，提示时间附带月日 */
const POINT_DAY_TIME_FORMAT = 'MM-DD HH:mm'

/** 趋势时间窗口选项 */
const rangeOptions = computed(() => MONITOR_TREND_RANGES.map(range => ({
  value: range,
  label: t(`page.system.monitor.trendRanges.${range}`),
})))

/**
 * 取出单项指标的趋势点
 * @param read 从采样点读取指标
 */
function buildPoints(read: (point: MonitorTrendPoint) => number | null): MonitorTrendTilePoint[] {
  const format = props.range === '24h'
    ? POINT_DAY_TIME_FORMAT
    : POINT_TIME_FORMAT

  return props.trend.map(point => ({
    time: formatDateTime(point.capturedAt, format),
    value: read(point),
  }))
}

/**
 * 百分比指标的纵轴上限，随趋势中的最大值在 10% 到 100% 之间调整，数值偏低时也能看出波动
 * @param points 趋势点
 */
function getPercentCeiling(points: MonitorTrendTilePoint[]): number {
  return clamp(getTrendCeiling(points.map(point => point.value)), PERCENT_MIN_CEILING, PERCENT_CEILING)
}

/** 最近一次的平均耗时，首次采样时用启动以来的平均值 */
const avgTimeMs = computed(() => {
  const latest = props.trend.findLast(point => point.avgTimeMs !== null)?.avgTimeMs

  if (latest !== undefined && latest !== null)
    return latest

  const count = toMetric(props.instance.http.requestCount)

  const total = toMetric(props.instance.http.totalTimeMs)

  return count && total !== null
    ? total / count
    : null
})

/** 四张趋势卡 */
const tiles = computed(() => {
  const cpu = getCpuPercent(props.instance)

  const heap = getHeapPercent(props.instance)

  const cpuPoints = buildPoints(point => point.cpu)

  const heapPoints = buildPoints(point => point.heap)

  const ratePoints = buildPoints(point => point.requestRate)

  const avgPoints = buildPoints(point => point.avgTimeMs)

  return [
    {
      key: 'cpu',
      title: t('page.system.monitor.cpu'),
      caption: t('page.system.monitor.processCpu', {
        value: formatPercent(ratioToPercent(props.instance.cpu.processUsage)),
      }),
      value: formatPercent(cpu),
      percent: cpu,
      points: cpuPoints,
      ceiling: getPercentCeiling(cpuPoints),
    },
    {
      key: 'heap',
      title: t('page.system.monitor.heap'),
      caption: `${formatBytes(props.instance.memory.heapUsed)} / ${formatBytes(props.instance.memory.heapMax)}`,
      value: formatPercent(heap),
      percent: heap,
      points: heapPoints,
      ceiling: getPercentCeiling(heapPoints),
    },
    {
      key: 'rate',
      title: t('page.system.monitor.requestRate'),
      caption: t('page.system.monitor.requestTotal', {
        value: formatCount(props.instance.http.requestCount),
      }),
      value: formatRate(props.requestRate),
      percent: null,
      points: ratePoints,
      ceiling: getTrendCeiling(ratePoints.map(point => point.value)),
    },
    {
      key: 'avg',
      title: t('page.system.monitor.avgTimeMs'),
      caption: t('page.system.monitor.maxTime', {
        value: formatCount(props.instance.http.maxTimeMs),
      }),
      value: formatCount(avgTimeMs.value ?? ''),
      percent: null,
      points: avgPoints,
      ceiling: getTrendCeiling(avgPoints.map(point => point.value)),
    },
  ]
})
</script>

<template>
  <section class="@container display-card gap-loose">
    <div class="row-between flex-wrap gap-tight">
      <div class="row gap-tight">
        <h2 class="text-title">
          {{ t('page.system.monitor.trendsTitle') }}
        </h2>
        <LoaderCircle
          v-if="props.loading"
          class="size-3.5 text-muted-foreground motion-safe:animate-spin"
          aria-hidden="true"
        />
      </div>
      <SegmentedButtonGroup
        :options="rangeOptions"
        :model-value="props.range"
        @update:model-value="emit('update:range', $event)"
      />
    </div>

    <div class="grid flex-1 auto-rows-fr grid-cols-1 gap-loose @xl:grid-cols-2">
      <MonitorTrendTile
        v-for="tile in tiles"
        :key="tile.key"
        :title="tile.title"
        :caption="tile.caption"
        :value="tile.value"
        :percent="tile.percent"
        :points="tile.points"
        :ceiling="tile.ceiling"
      />
    </div>
  </section>
</template>
