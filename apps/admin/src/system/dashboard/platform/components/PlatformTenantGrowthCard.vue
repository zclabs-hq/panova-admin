<script setup lang="ts">
import type { DashboardWidgetProps } from '@panova/framework/plugin'
import type { PlatformDashboardDailyCount } from '@panova/framework/service/api'
import type { ChartConfig } from '@panova/ui/components/ui/chart'
import { DashboardWidgetCard } from '@panova/framework/components/dashboard'
import {
  ChartContainer,
  ChartCrosshair,
  ChartTooltip,
  ChartTooltipContent,
  componentToString,
} from '@panova/ui/components/ui/chart'
import { countAxisTicks, createTickFormatter, indexAccessor, pickTickIndexes, useDashboardChartDuration } from '@panova/ui/lib/chart'
import { VisAxis, VisGroupedBar, VisXYContainer } from '@unovis/vue'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { usePlatformDashboardOverview } from '../composables/usePlatformDashboardOverview'

// 平台近 7 天新增租户柱状图
defineOptions({ name: 'PlatformTenantGrowthCard' })

/** 工作台卡片容器传入的布局参数 */
defineProps<DashboardWidgetProps>()

const { t } = useI18n()

/** 图表过渡时长，单位为毫秒 */
const chartDuration = useDashboardChartDuration()

/** 共享平台概览查询 */
const overviewQuery = usePlatformDashboardOverview()

/** 仅展示平台概览返回的最近七天 */
const points = computed<PlatformDashboardDailyCount[]>(() => (
  overviewQuery.data.value?.tenantGrowthTrend.slice(-7) ?? []
))

/** 横轴抽样刻度下标 */
const tickIndexes = computed(() => pickTickIndexes(points.value.length))

/** 纵轴用整数刻度，便于读取新增租户数 */
const countTicks = computed(() => countAxisTicks(Math.max(0, ...points.value.map(point => point.count))))

/** 柱条配色 */
const barColors = ['var(--chart-1)']

// 读取柱状图中某一天的新增租户数
const barValues = [
  (point: PlatformDashboardDailyCount) => point.count,
]

/** 图表系列配置 */
const chartConfig = computed<ChartConfig>(() => ({
  count: {
    label: t('page.platformDashboard.joined'),
    color: barColors[0],
  },
}))

/** 将横轴下标格式化为月-日文本 */
const formatDateTick = createTickFormatter(() => points.value, point => point.date.slice(5))
</script>

<template>
  <DashboardWidgetCard
    class="h-full"
    :title="t('page.platformDashboard.widgetTenantGrowthTitle')"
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
      role="img"
      :aria-label="t('page.platformDashboard.widgetTenantGrowthTitle')"
    >
      <VisXYContainer :duration="chartDuration" :data="points" :y-domain="[0, countTicks.at(-1) ?? 1]" :margin="{ left: 8, right: 8 }">
        <VisGroupedBar
          :x="indexAccessor"
          :y="barValues"
          :color="barColors"
          :rounded-corners="4"
          :bar-padding="0.25"
        />
        <VisAxis
          type="x"
          :tick-line="false"
          :domain-line="false"
          :grid-line="false"
          :tick-values="tickIndexes"
          :tick-format="formatDateTick"
        />
        <VisAxis type="y" :tick-values="countTicks" :tick-line="false" :domain-line="false" />
        <ChartTooltip />
        <ChartCrosshair
          :template="componentToString(chartConfig, ChartTooltipContent, { labelKey: 'date' })"
          :x="indexAccessor"
          :y="barValues"
          color="transparent"
        />
      </VisXYContainer>
    </ChartContainer>
  </DashboardWidgetCard>
</template>
