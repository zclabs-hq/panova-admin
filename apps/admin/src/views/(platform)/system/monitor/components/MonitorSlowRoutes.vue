<script setup lang="ts">
import type { MonitorInstanceResult } from '@panova/framework/service/api'
import { useViewport } from '@panova/utils/composables/useViewport'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatCount, splitRoute, toMetric } from '../shared'
import MonitorStackBar from './MonitorStackBar.vue'

// 慢接口排行，平均耗时和近期最长耗时共用同一刻度
defineOptions({ name: 'MonitorSlowRoutes' })

const props = defineProps<{
  /** 当前展示的实例 */
  instance: MonitorInstanceResult
}>()

const { t } = useI18n()

/** 手机上改成堆叠列表 */
const { isMobile } = useViewport()

/** 桌面端列宽，表头和数据行共用 */
const COLUMNS_CLASS = 'grid grid-cols-[1rem_minmax(0,1.2fr)_minmax(4rem,1fr)_3rem_4.5rem_6rem] items-center gap-tight'

/** 排行数据 */
const routes = computed(() => {
  const slowest = props.instance.http.slowestRoutes

  // 近期没有请求时，最长耗时会归零，计算刻度时仍要考虑平均耗时
  const top = Math.max(1, ...slowest.flatMap(route => [toMetric(route.avgTimeMs) ?? 0, toMetric(route.maxTimeMs) ?? 0]))

  return slowest.map((route, index) => {
    const avg = toMetric(route.avgTimeMs) ?? 0

    // 近期最长耗时可能低于平均耗时，浅色段的长度不能为负
    const max = Math.max(avg, toMetric(route.maxTimeMs) ?? 0)

    return {
      ...splitRoute(route.route),
      key: route.route,
      rank: index + 1,
      avgPercent: avg / top * 100,
      restPercent: (max - avg) / top * 100,
      count: formatCount(route.count),
      avg: formatCount(route.avgTimeMs),
      max: formatCount(route.maxTimeMs),
    }
  })
})
</script>

<template>
  <section class="display-card gap-base">
    <div class="row-between flex-wrap gap-tight">
      <div class="row-inline flex-wrap gap-tight">
        <h2 class="text-title">
          {{ t('page.system.monitor.slowestRoutes') }}
        </h2>
        <span class="text-caption-muted">{{ t('page.system.monitor.sortedByAvg') }}</span>
      </div>
      <div class="row-inline flex-wrap gap-x-base gap-y-1 text-caption-muted">
        <span class="row-inline gap-1"><span class="size-2.5 rounded-xs bg-chart-1" aria-hidden="true" />{{ t('page.system.monitor.legendAvg') }}</span>
        <span class="row-inline gap-1"><span class="size-2.5 rounded-xs bg-chart-1/30" aria-hidden="true" />{{ t('page.system.monitor.legendMax') }}</span>
      </div>
    </div>

    <p v-if="routes.length === 0" class="state-empty-muted">
      {{ t('page.system.monitor.noRoutes') }}
    </p>

    <div v-else-if="isMobile" class="col gap-base">
      <div v-for="route in routes" :key="route.key" class="col min-w-0 gap-1">
        <span class="row min-w-0 gap-tight text-sm">
          <span v-if="route.method" class="w-10 shrink-0 keycap-muted text-center">{{ route.method }}</span>
          <span class="min-w-0 wrap-anywhere">{{ route.path }}</span>
        </span>
        <MonitorStackBar class="h-2" :first="route.avgPercent" :second="route.restPercent" />
        <span class="row-between flex-wrap gap-tight text-caption-muted">
          <span>{{ t('page.system.monitor.routeCountValue', { count: route.count }) }}</span>
          <span>{{ t('page.system.monitor.routeSpread', { avg: route.avg, max: route.max }) }}</span>
        </span>
      </div>
    </div>

    <div v-else class="col">
      <div class="border-b border-border pb-1 text-label-muted" :class="COLUMNS_CLASS">
        <span />
        <span>{{ t('page.system.monitor.columnRoute') }}</span>
        <span>{{ t('page.system.monitor.columnSpread') }}</span>
        <span class="text-right">{{ t('page.system.monitor.routeCount') }}</span>
        <span class="text-right">{{ t('page.system.monitor.columnAvg') }}</span>
        <span class="text-right">{{ t('page.system.monitor.columnMax') }}</span>
      </div>
      <div
        v-for="route in routes"
        :key="route.key"
        class="min-h-control border-b divider-soft py-1 text-sm last:border-b-0"
        :class="COLUMNS_CLASS"
      >
        <span class="text-center text-label-muted">{{ route.rank }}</span>
        <span class="row min-w-0 gap-tight">
          <span v-if="route.method" class="w-10 shrink-0 keycap-muted text-center">{{ route.method }}</span>
          <span class="min-w-0 wrap-anywhere">{{ route.path }}</span>
        </span>
        <MonitorStackBar class="h-2" :first="route.avgPercent" :second="route.restPercent" />
        <span class="text-right text-muted-foreground">{{ route.count }}</span>
        <span class="text-right font-semibold">{{ route.avg }}</span>
        <span class="text-right text-muted-foreground">{{ route.max }}</span>
      </div>
    </div>
  </section>
</template>
