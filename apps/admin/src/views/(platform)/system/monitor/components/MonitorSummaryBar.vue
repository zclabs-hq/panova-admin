<script setup lang="ts">
import type { MonitorInstanceResult } from '@panova/framework/service/api'
import type { UseMonitorOverviewReturn } from '../composables/useMonitorOverview'
import type { MonitorSeverity } from '../shared'
import { ChevronDown, RefreshCw } from '@lucide/vue'
import { formatDateTime } from '@panova/framework/lib/dayjs'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { Button } from '@panova/ui/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@panova/ui/components/ui/collapsible'
import { cn } from '@panova/ui/lib/cn'
import { TONE_STYLES } from '@panova/ui/lib/tone'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  calculateUsagePercent,
  formatCount,
  formatPercent,
  formatRate,
  getCpuPercent,
  getHeapPercent,
  getInstanceSeverity,
  getUsageToneClass,
  MONITOR_POLL_SECONDS,
  sumMetrics,
} from '../shared'
import MonitorSeverityIcon from './MonitorSeverityIcon.vue'

// 页面顶部的总状态、汇总指标和刷新控制
defineOptions({ name: 'MonitorSummaryBar' })

const props = defineProps<{
  /** 概览状态 */
  ctx: UseMonitorOverviewReturn
  /** 当前展示的实例 */
  instance: MonitorInstanceResult
}>()

const { t } = useI18n()

/** 各严重程度的徽标样式 */
const SEVERITY_BADGE_CLASSES: Readonly<Record<MonitorSeverity, string>> = Object.freeze({
  ok: TONE_STYLES.success.badge,
  warn: TONE_STYLES.warning.badge,
  bad: TONE_STYLES.destructive.badge,
})

/** 刷新失败时只显示旧数据的时分秒，文字更短 */
const REFRESH_FAILED_TIME_FORMAT = 'HH:mm:ss'

/** 是否只有一个在线实例 */
const isSingle = computed(() => props.ctx.instances.value.length === 1)

/** 总状态 */
const summary = computed(() => {
  const instances = props.ctx.instances.value

  const count = instances.length

  const bad = instances.filter(instance => getInstanceSeverity(instance) === 'bad').length

  const warn = instances.filter(instance => getInstanceSeverity(instance) === 'warn').length

  const severity: MonitorSeverity = bad > 0
    ? 'bad'
    : warn > 0
      ? 'warn'
      : 'ok'

  const fleetText = bad > 0 && warn > 0
    ? t('page.system.monitor.summaryMixed', { count, bad, warn })
    : bad > 0
      ? t('page.system.monitor.summaryBad', { count, bad })
      : warn > 0
        ? t('page.system.monitor.summaryWarn', { count, warn })
        : t('page.system.monitor.summaryOk', { count })

  return {
    severity,
    title: t(`page.system.monitor.summaryTitle.${severity}`),
    text: isSingle.value
      ? props.instance.instanceId
      : fleetText,
  }
})

/** 全部实例的汇总指标 */
const fleetFacts = computed(() => {
  const instances = props.ctx.instances.value

  const rates = Object.values(props.ctx.requestRates.value)

  const cpuValues = instances.flatMap(instance => getCpuPercent(instance) ?? [])

  const heapValues = instances.flatMap(instance => getHeapPercent(instance) ?? [])

  const avgCpu = cpuValues.length > 0
    ? cpuValues.reduce((total, value) => total + value, 0) / cpuValues.length
    : null

  const topHeap = heapValues.length > 0
    ? Math.max(...heapValues)
    : null

  const poolActive = sumMetrics(instances.map(instance => instance.datasource.active))

  const poolMax = sumMetrics(instances.map(instance => instance.datasource.max))

  const errors = sumMetrics(instances.map(instance => instance.logEvents.errors))

  return [
    {
      key: 'requests',
      label: t('page.system.monitor.fleetRequests'),
      value: formatRate(rates.length > 0
        ? rates.reduce((total, rate) => total + rate, 0)
        : null),
      toneClass: '',
    },
    {
      key: 'cpu',
      label: t('page.system.monitor.fleetAvgCpu'),
      value: formatPercent(avgCpu),
      toneClass: getUsageToneClass(avgCpu),
    },
    {
      key: 'heap',
      label: t('page.system.monitor.fleetTopHeap'),
      value: formatPercent(topHeap),
      toneClass: getUsageToneClass(topHeap),
    },
    {
      key: 'pool',
      label: t('page.system.monitor.fleetPool'),
      value: `${formatCount(poolActive)} / ${formatCount(poolMax)}`,
      toneClass: getUsageToneClass(calculateUsagePercent(poolActive, poolMax)),
    },
    {
      key: 'errors',
      label: t('page.system.monitor.fleetErrors'),
      value: formatCount(errors),
      toneClass: errors > 0
        ? 'text-destructive'
        : '',
    },
  ]
})

/** 单实例时可展开运行信息，多实例时始终显示汇总指标 */
const facts = computed(() => isSingle.value
  ? props.ctx.runtimeRows.value.map(row => ({ ...row, toneClass: '' }))
  : fleetFacts.value)

/** 刷新间隔选项 */
const pollOptions = computed(() => MONITOR_POLL_SECONDS.map(seconds => ({
  label: t('page.system.monitor.pollIntervalSeconds', { n: seconds }),
  value: seconds,
})))

/**
 * 只接受单选的刷新间隔
 * @param value 选择框回写的值
 */
function handlePollChange(value: unknown) {
  if (typeof value === 'number')
    props.ctx.selectPollSeconds(value)
}
</script>

<template>
  <section class="@container display-card gap-base">
    <Collapsible :key="isSingle ? 'runtime' : 'fleet'" :default-open="!isSingle">
      <div class="row-between flex-wrap gap-base">
        <div class="row min-w-0 gap-base">
          <span class="row-center size-10 shrink-0 rounded-full" :class="SEVERITY_BADGE_CLASSES[summary.severity]">
            <MonitorSeverityIcon class="size-5" :severity="summary.severity" />
          </span>
          <div class="row min-w-0 flex-wrap gap-x-base gap-y-0.5">
            <h1 class="text-title-lg">
              {{ summary.title }}
            </h1>
            <p class="text-description-muted wrap-anywhere">
              {{ summary.text }}
            </p>
            <CollapsibleTrigger v-if="isSingle" as-child>
              <Button type="button" variant="ghost" size="sm" class="group text-muted-foreground">
                {{ t('page.system.monitor.runtime') }}
                <ChevronDown class="size-3.5 group-data-[state=open]:rotate-180 motion-safe:transition-transform" aria-hidden="true" />
              </Button>
            </CollapsibleTrigger>
          </div>
        </div>

        <div class="row flex-wrap gap-tight">
          <span v-if="props.ctx.hasError.value" class="text-xs text-warning" role="status">
            {{ t('page.system.monitor.refreshFailed', { time: formatDateTime(props.instance.capturedAt, REFRESH_FAILED_TIME_FORMAT) }) }}
          </span>
          <span v-else class="text-caption-muted">
            {{ t('page.system.monitor.capturedAt', { time: formatDateTime(props.instance.capturedAt) }) }}
          </span>
          <OptionSelect
            class="w-24"
            search-mode="none"
            :aria-label="t('page.system.monitor.pollInterval')"
            :model-value="props.ctx.pollSeconds.value"
            :options="pollOptions"
            :placeholder="t('page.system.monitor.pollInterval')"
            @update:model-value="handlePollChange"
          />
          <ActionIconButton variant="outline" :tight="false" :label="t('common.refresh')" :loading="props.ctx.loading.value" @click="props.ctx.refresh">
            <RefreshCw aria-hidden="true" />
          </ActionIconButton>
        </div>
      </div>

      <CollapsibleContent>
        <dl
          class="grid grid-cols-2 gap-base pt-base @lg:grid-cols-3 @4xl:grid-cols-5"
          :aria-label="t(isSingle ? 'page.system.monitor.runtime' : 'page.system.monitor.fleet')"
        >
          <div v-for="fact in facts" :key="fact.key" class="col min-w-0 gap-0.5 @4xl:border-l @4xl:pl-base @4xl:first:border-0 @4xl:first:pl-0">
            <dt class="text-caption-muted">
              {{ fact.label }}
            </dt>
            <dd :class="cn('wrap-anywhere', isSingle ? 'text-sm font-medium' : 'text-lg font-bold', fact.toneClass)">
              {{ fact.value }}
            </dd>
          </div>
        </dl>
      </CollapsibleContent>
    </Collapsible>

    <slot />
  </section>
</template>
