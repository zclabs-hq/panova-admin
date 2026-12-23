<script setup lang="ts">
import type { MonitorInstanceResult } from '@panova/framework/service/api'
import type { UseMonitorOverviewReturn } from '../composables/useMonitorOverview'
import { AsidePanel } from '@panova/framework/components/page'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { PlainButton } from '@panova/ui/components/ui-ext/plain-button'
import { Tabs, TabsList, TabsTrigger } from '@panova/ui/components/ui/tabs'
import { cn } from '@panova/ui/lib/cn'
import { computed, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  calculateUsagePercent,
  formatCount,
  formatRate,
  getCpuPercent,
  getHeapPercent,
  getInstanceSeverity,
  getUsageBarClass,
  getUsageToneClass,
  MONITOR_MISSING_METRIC,
  MONITOR_RAIL_RICH_LIMIT,
  MONITOR_RAIL_SEARCH_THRESHOLD,
  toMetric,
} from '../shared'
import MonitorRuntimeList from './MonitorRuntimeList.vue'
import MonitorSeverityIcon from './MonitorSeverityIcon.vue'
import MonitorStackBar from './MonitorStackBar.vue'

// 宽屏的实例栏：切换实例，并排看各实例的资源，底部放当前实例的运行信息
defineOptions({ name: 'MonitorInstanceRail' })

const props = defineProps<{
  /** 概览状态 */
  ctx: UseMonitorOverviewReturn
  /** 当前展示的实例 */
  instance: MonitorInstanceResult
}>()

const { t } = useI18n()

/** 筛选取值 */
type InstanceFilter = 'all' | 'bad' | 'warn'

/** 可选的筛选取值 */
const FILTERS: readonly InstanceFilter[] = Object.freeze(['all', 'bad', 'warn'])

/** 搜索关键字 */
const keyword = shallowRef<string | number>('')

/** 当前筛选 */
const filter = shallowRef<InstanceFilter>('all')

/** 实例少时用卡片并排看资源 */
const isRich = computed(() => props.ctx.instances.value.length <= MONITOR_RAIL_RICH_LIMIT)

/** 实例多时才需要搜索和筛选 */
const showFilters = computed(() => props.ctx.instances.value.length > MONITOR_RAIL_SEARCH_THRESHOLD)

/** 筛选页签及数量 */
const filterTabs = computed(() => FILTERS.map(value => ({
  value,
  label: t(`page.system.monitor.filter.${value}`, {
    count: value === 'all'
      ? props.ctx.instances.value.length
      : props.ctx.instances.value.filter(instance => getInstanceSeverity(instance) === value).length,
  }),
})))

/** 实例栏显示的内容 */
const rows = computed(() => {
  const search = String(keyword.value).trim().toLowerCase()

  return props.ctx.instances.value
    .filter((instance) => {
      const severity = getInstanceSeverity(instance)

      return (filter.value === 'all' || severity === filter.value)
        && (!search || instance.instanceId.toLowerCase().includes(search))
    })
    .map((instance) => {
      const cpu = getCpuPercent(instance)

      const heap = getHeapPercent(instance)

      const pool = calculateUsagePercent(instance.datasource.active, instance.datasource.max)

      const threads = calculateUsagePercent(instance.tomcat.busy, instance.tomcat.max)

      return {
        id: instance.instanceId,
        severity: getInstanceSeverity(instance),
        selected: instance.instanceId === props.instance.instanceId,
        cpu,
        heap,
        rate: formatRate(props.ctx.requestRates.value[instance.instanceId] ?? null),
        uptime: props.ctx.formatUptime(toMetric(instance.runtime.uptimeSeconds)),
        meters: [
          {
            key: 'cpu',
            label: t('page.system.monitor.meterCpu'),
            percent: cpu,
            value: formatShortPercent(cpu),
          },
          {
            key: 'heap',
            label: t('page.system.monitor.meterHeap'),
            percent: heap,
            value: formatShortPercent(heap),
          },
          {
            key: 'pool',
            label: t('page.system.monitor.meterPool'),
            percent: pool,
            value: `${formatCount(instance.datasource.active)}/${formatCount(instance.datasource.max)}`,
          },
          {
            key: 'threads',
            label: t('page.system.monitor.meterThreads'),
            percent: threads,
            value: `${formatCount(instance.tomcat.busy)}/${formatCount(instance.tomcat.max)}`,
          },
        ],
      }
    })
})

/**
 * 实例栏空间有限，百分比不带小数
 * @param percent 百分比
 */
function formatShortPercent(percent: number | null) {
  return percent === null
    ? MONITOR_MISSING_METRIC
    : `${Math.round(percent)}%`
}

/**
 * 只接受已知的筛选取值
 * @param value 页签回写的值
 */
function handleFilterChange(value: string | number) {
  filter.value = FILTERS.find(item => item === value) ?? 'all'
}
</script>

<template>
  <AsidePanel
    class="w-64 shrink-0"
    content-class="relative min-h-36 px-0 pb-0"
    footer-class="p-tight"
    :title="t('page.system.monitor.instance')"
  >
    <template #actions>
      <span class="text-caption-muted">
        {{ t('page.system.monitor.instanceOnline', { count: props.ctx.instances.value.length }) }}
      </span>
    </template>

    <template v-if="showFilters" #before-content>
      <div class="col gap-tight p-tight">
        <TextInput
          v-model="keyword"
          :aria-label="t('page.system.monitor.searchInstance')"
          :placeholder="t('page.system.monitor.searchInstance')"
        />
        <Tabs :model-value="filter" @update:model-value="handleFilterChange">
          <TabsList class="tabs-list-compact w-full">
            <TabsTrigger
              v-for="tab in filterTabs"
              :key="tab.value"
              :value="tab.value"
              class="tabs-trigger-compact flex-1"
            >
              {{ tab.label }}
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
    </template>

    <!-- 列表绝对定位在内容区里滚动，实例再多也不会撑高整页 -->
    <div class="absolute inset-0 col overflow-y-auto p-tight" :class="isRich ? 'gap-tight' : 'gap-1'">
      <PlainButton
        v-for="row in rows"
        :key="row.id"
        :aria-pressed="row.selected"
        :class="cn(
          'col w-full justify-between gap-1 rounded-md border p-tight text-left',
          isRich ? 'max-h-44 flex-auto' : 'shrink-0',
          row.selected ? 'border-transparent bg-selection' : 'interactive-muted',
          !row.selected && (isRich ? 'border-border' : 'border-transparent'),
        )"
        @click="props.ctx.selectInstance(row.id)"
      >
        <span class="row min-w-0 gap-tight">
          <MonitorSeverityIcon class="size-3.5" :severity="row.severity" />
          <span
            class="truncate text-sm font-medium"
            :class="row.selected ? 'text-selection-foreground' : 'text-foreground'"
          >
            {{ row.id }}
          </span>
        </span>

        <template v-if="isRich">
          <span class="col gap-1">
            <span
              v-for="meter in row.meters"
              :key="meter.key"
              class="grid grid-cols-[2rem_minmax(0,1fr)_3rem] items-center gap-tight text-caption-muted"
            >
              <span>{{ meter.label }}</span>
              <MonitorStackBar
                class="h-1.5"
                :first="meter.percent ?? 0"
                :first-class="getUsageBarClass(meter.percent)"
                :track-class="row.selected ? 'bg-background' : 'bg-muted'"
              />
              <span :class="cn('text-right font-medium', getUsageToneClass(meter.percent) || 'text-foreground')">
                {{ meter.value }}
              </span>
            </span>
          </span>
          <span class="row-between gap-tight text-caption-muted">
            <span>{{ t('page.system.monitor.ratePerSecond', { value: row.rate }) }}</span>
            <span class="truncate">{{ t('page.system.monitor.uptimeShort', { value: row.uptime }) }}</span>
          </span>
        </template>

        <span v-else class="row-between gap-tight text-caption-muted">
          <span>
            {{ t('page.system.monitor.meterCpu') }}
            <span :class="cn('font-medium', getUsageToneClass(row.cpu) || 'text-foreground')">{{ formatShortPercent(row.cpu) }}</span>
          </span>
          <span>
            {{ t('page.system.monitor.meterHeap') }}
            <span :class="cn('font-medium', getUsageToneClass(row.heap) || 'text-foreground')">{{ formatShortPercent(row.heap) }}</span>
          </span>
          <span>{{ t('page.system.monitor.ratePerSecond', { value: row.rate }) }}</span>
        </span>
      </PlainButton>
      <p v-if="rows.length === 0" class="state-empty-muted">
        {{ t('common.empty') }}
      </p>
    </div>

    <template #footer>
      <MonitorRuntimeList :ctx="props.ctx" />
    </template>
  </AsidePanel>
</template>
