<script setup lang="ts">
import type { MonitorInstanceResult, MonitorMetric } from '@panova/framework/service/api'
import { cn } from '@panova/ui/lib/cn'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { calculateUsagePercent, formatBytes, formatCount, formatPercent, getUsageBarClass, getUsageToneClass, toMetric } from '../shared'
import MonitorStackBar from './MonitorStackBar.vue'

// 物理内存、磁盘、数据库连接和 Tomcat 线程的容量
defineOptions({ name: 'MonitorCapacityCard' })

const props = defineProps<{
  /** 当前展示的实例 */
  instance: MonitorInstanceResult
}>()

const { t } = useI18n()

/** 槽位条最多显示的格数，连接上限更大时按比例缩放 */
const MAX_POOL_SLOTS = 40

/** 容量下方的一项明细，如活跃连接数、空闲线程数 */
interface MonitorGaugeStat {
  key: string
  label: string
  value: string
  toneClass: string
}

/** 一项容量的展示数据：标题、数值、占用条和明细 */
interface MonitorGauge {
  key: string
  label: string
  value: string
  detail: string
  toneClass: string
  first: number
  second: number
  firstClass: string
  slots: string[]
  stats: MonitorGaugeStat[]
}

/**
 * 计数大于 0 时标红
 * @param value 计数
 */
function getAlertClass(value: MonitorMetric) {
  return (toMetric(value) ?? 0) > 0
    ? 'text-destructive'
    : 'text-foreground'
}

/**
 * 用总量和可用量算出已用量
 * @param total 总量
 * @param free 可用量
 */
function getUsed(total: MonitorMetric, free: MonitorMetric): MonitorMetric {
  const totalValue = toMetric(total)

  const freeValue = toMetric(free)

  return totalValue === null || freeValue === null
    ? ''
    : totalValue - freeValue
}

/**
 * 内存、磁盘这类按字节计算的容量
 * @param key 列表键
 * @param label 名称
 * @param total 总量
 * @param free 可用量
 */
function buildByteGauge(key: string, label: string, total: MonitorMetric, free: MonitorMetric): MonitorGauge {
  const used = getUsed(total, free)

  const percent = calculateUsagePercent(used, total)

  return {
    key,
    label,
    value: formatPercent(percent),
    detail: `${formatBytes(used)} / ${formatBytes(total)}`,
    toneClass: getUsageToneClass(percent),
    first: percent ?? 0,
    second: 0,
    firstClass: getUsageBarClass(percent),
    slots: [],
    stats: [],
  }
}

/** 数据库连接的占用情况，每格代表一个连接 */
const poolSlots = computed(() => {
  const { active, idle, max } = props.instance.datasource

  const maxValue = toMetric(max) ?? 0

  const total = Math.min(maxValue, MAX_POOL_SLOTS)

  if (total === 0)
    return []

  // 使用中的格数，有连接时至少一格
  const activeSlots = Math.ceil((toMetric(active) ?? 0) / maxValue * total)

  const idleSlots = Math.round((toMetric(idle) ?? 0) / maxValue * total)

  const activeClass = getUsageBarClass(calculateUsagePercent(active, max))

  return Array.from({ length: total }, (_, index) => {
    if (index < activeSlots)
      return activeClass

    return index < activeSlots + idleSlots
      ? 'bg-chart-1/30'
      : 'bg-muted'
  })
})

/** 四项容量 */
const gauges = computed<MonitorGauge[]>(() => {
  const { memory, disk, datasource, tomcat } = props.instance

  const poolPercent = calculateUsagePercent(datasource.active, datasource.max)

  const tomcatPercent = calculateUsagePercent(tomcat.busy, tomcat.max)

  const tomcatIdle = Math.max(0, (toMetric(tomcat.current) ?? 0) - (toMetric(tomcat.busy) ?? 0))

  return [
    buildByteGauge('memory', t('page.system.monitor.physicalMemory'), memory.physicalTotal, memory.physicalFree),
    buildByteGauge('disk', t('page.system.monitor.disk'), disk.total, disk.free),
    {
      key: 'pool',
      label: t('page.system.monitor.pool'),
      value: formatCount(datasource.active),
      detail: `/ ${formatCount(datasource.max)}`,
      toneClass: getUsageToneClass(poolPercent),
      first: 0,
      second: 0,
      firstClass: '',
      slots: poolSlots.value,
      stats: [
        {
          key: 'active',
          label: t('page.system.monitor.poolActive'),
          value: formatCount(datasource.active),
          toneClass: 'text-foreground',
        },
        {
          key: 'idle',
          label: t('page.system.monitor.poolIdle'),
          value: formatCount(datasource.idle),
          toneClass: 'text-foreground',
        },
        {
          key: 'pending',
          label: t('page.system.monitor.poolPending'),
          value: formatCount(datasource.pending),
          toneClass: getAlertClass(datasource.pending),
        },
        {
          key: 'timeouts',
          label: t('page.system.monitor.poolTimeouts'),
          value: formatCount(datasource.timeouts),
          toneClass: getAlertClass(datasource.timeouts),
        },
      ],
    },
    {
      key: 'tomcat',
      label: t('page.system.monitor.tomcat'),
      value: formatCount(tomcat.busy),
      detail: `/ ${formatCount(tomcat.max)}`,
      toneClass: getUsageToneClass(tomcatPercent),
      first: tomcatPercent ?? 0,
      second: calculateUsagePercent(tomcatIdle, tomcat.max) ?? 0,
      firstClass: getUsageBarClass(tomcatPercent),
      slots: [],
      stats: [
        {
          key: 'busy',
          label: t('page.system.monitor.tomcatBusy'),
          value: formatCount(tomcat.busy),
          toneClass: 'text-foreground',
        },
        {
          key: 'idle',
          label: t('page.system.monitor.tomcatIdle'),
          value: formatCount(tomcatIdle),
          toneClass: 'text-foreground',
        },
        {
          key: 'current',
          label: t('page.system.monitor.tomcatCurrent'),
          value: formatCount(tomcat.current),
          toneClass: 'text-foreground',
        },
      ],
    },
  ]
})
</script>

<template>
  <section class="display-card justify-between gap-base">
    <h2 class="text-title">
      {{ t('page.system.monitor.capacity') }}
    </h2>
    <div v-for="gauge in gauges" :key="gauge.key" class="col gap-1">
      <div class="flex flex-wrap items-baseline justify-between gap-x-tight gap-y-1">
        <span class="text-description-muted">{{ gauge.label }}</span>
        <span class="flex min-w-0 flex-wrap items-baseline gap-1 text-sm">
          <strong :class="cn('text-base font-bold', gauge.toneClass)">{{ gauge.value }}</strong>
          <span class="text-muted-foreground">{{ gauge.detail }}</span>
        </span>
      </div>
      <span v-if="gauge.slots.length > 0" class="row h-3 gap-0.5" aria-hidden="true">
        <span v-for="(slotClass, index) in gauge.slots" :key="index" class="h-full flex-1 rounded-xs" :class="slotClass" />
      </span>
      <MonitorStackBar v-else class="h-2" :first="gauge.first" :second="gauge.second" :first-class="gauge.firstClass" />
      <div v-if="gauge.stats.length > 0" class="row-between flex-wrap gap-tight text-caption-muted">
        <span v-for="stat in gauge.stats" :key="stat.key" class="whitespace-nowrap">
          {{ stat.label }} <span :class="cn('font-semibold', stat.toneClass)">{{ stat.value }}</span>
        </span>
      </div>
    </div>
  </section>
</template>
