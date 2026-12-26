<script setup lang="ts">
import type { DashboardWidgetProps } from '@panova/framework/plugin'
import type { PlatformDashboardApiTrendPoint } from '@panova/framework/service/api'
import type { ChartConfig } from '@panova/ui/components/ui/chart'
import { DashboardWidgetCard } from '@panova/framework/components/dashboard'
import {
  ChartContainer,
  ChartCrosshair,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  componentToString,
} from '@panova/ui/components/ui/chart'
import { createTickFormatter, formatCompact, indexAccessor, useDashboardChartDuration } from '@panova/ui/lib/chart'
import { VisArea, VisAxis, VisLine, VisXYContainer } from '@unovis/vue'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { usePlatformDashboardOverview } from '../composables/usePlatformDashboardOverview'

// 平台近 7 天接口调用与异常趋势面积图
defineOptions({ name: 'PlatformApiTrendCard' })

/** 工作台卡片容器传入的布局参数 */
defineProps<DashboardWidgetProps>()

const { t } = useI18n()

/** 图表过渡时长，单位为毫秒 */
const chartDuration = useDashboardChartDuration()

/** 共享平台概览查询 */
const overviewQuery = usePlatformDashboardOverview()

/** 近 7 天接口与异常趋势数据 */
const points = computed<PlatformDashboardApiTrendPoint[]>(() => (
  overviewQuery.data.value?.recentApiTrend ?? []
))

/** 全部横轴下标 */
const tickIndexes = computed(() => points.value.map((_, index) => index))

/** 接口与异常两条曲线配色 */
const seriesColors = ['var(--chart-1)', 'var(--chart-5)']

// 读取当天的接口请求数和异常数
const seriesValues = [
  (point: PlatformDashboardApiTrendPoint) => point.apiCount,
  (point: PlatformDashboardApiTrendPoint) => point.exceptionCount,
]

/** 图表系列配置 */
const chartConfig = computed<ChartConfig>(() => ({
  apiCount: {
    label: t('page.platformDashboard.apiRequestsSeries'),
    color: seriesColors[0],
  },
  exceptionCount: {
    label: t('page.platformDashboard.exceptionsSeries'),
    color: seriesColors[1],
  },
}))

/** 横轴下标转为月-日标签 */
const formatDateTick = createTickFormatter(() => points.value, point => point.date.slice(5))
</script>

<template>
  <DashboardWidgetCard
    class="h-full"
    :title="t('page.platformDashboard.widgetApiTrendTitle')"
    :loading="overviewQuery.isPending.value"
    :error="overviewQuery.isError.value"
    :error-message="t('page.platformDashboard.loadFailed')"
    :retrying="overviewQuery.isRefetching.value"
    :empty-text="points.length === 0 ? t('common.empty') : undefined"
    @retry="overviewQuery.refetch()"
  >
    <ChartContainer
      :config="chartConfig"
      class="aspect-auto h-64"
      cursor
      role="img"
      :aria-label="t('page.platformDashboard.widgetApiTrendTitle')"
    >
      <VisXYContainer :duration="chartDuration" :data="points" :margin="{ left: 8, right: 16 }">
        <VisArea
          :x="indexAccessor"
          :y="seriesValues"
          :color="seriesColors"
          :opacity="0.2"
        />
        <VisLine
          :x="indexAccessor"
          :y="seriesValues"
          :color="seriesColors"
          :line-width="1.5"
        />
        <VisAxis
          type="x"
          :tick-line="false"
          :domain-line="false"
          :grid-line="false"
          :tick-values="tickIndexes"
          :tick-format="formatDateTick"
        />
        <VisAxis type="y" :num-ticks="4" :tick-line="false" :domain-line="false" :tick-format="formatCompact" />
        <ChartTooltip />
        <ChartCrosshair
          :template="componentToString(chartConfig, ChartTooltipContent, { labelKey: 'date' })"
          :x="indexAccessor"
          :y="seriesValues"
          :color="seriesColors"
        />
      </VisXYContainer>
      <ChartLegendContent />
    </ChartContainer>
  </DashboardWidgetCard>
</template>
