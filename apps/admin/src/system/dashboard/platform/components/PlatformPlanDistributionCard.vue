<script setup lang="ts">
import type { DashboardWidgetProps } from '@panova/framework/plugin'
import type { PlatformDashboardPlanDistribution } from '@panova/framework/service/api'
import type { ChartConfig } from '@panova/ui/components/ui/chart'
import { DashboardWidgetCard } from '@panova/framework/components/dashboard'
import {
  ChartContainer,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  componentToString,
} from '@panova/ui/components/ui/chart'
import { DONUT_CENTER_LABEL_STYLE, useDashboardChartDuration } from '@panova/ui/lib/chart'
import { Donut } from '@unovis/ts'
import { VisDonut, VisSingleContainer } from '@unovis/vue'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { usePlatformDashboardOverview } from '../composables/usePlatformDashboardOverview'

// 平台各套餐的租户分布环形图
defineOptions({ name: 'PlatformPlanDistributionCard' })

/** 工作台卡片容器传入的布局参数 */
defineProps<DashboardWidgetProps>()

const { t } = useI18n()

/** 图表过渡时长，单位为毫秒 */
const chartDuration = useDashboardChartDuration()

/** 共享平台概览查询 */
const overviewQuery = usePlatformDashboardOverview()

/** 环形图预设语义色板 */
const CHART_COLORS = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
]

/** 套餐分布切片；以切片键重复存一份数量，悬浮提示按配置键取值 */
type PlanSlice = {
  key: string
  planName: string
  tenantCount: number
  color: string
} & Partial<Record<string, string | number>>

/** 带有稳定颜色键的套餐分布切片 */
const slices = computed<PlanSlice[]>(() => {
  const rows: PlatformDashboardPlanDistribution[] = overviewQuery.data.value?.planDistributions ?? []

  return rows.map((row, index) => {
    const key = row.planId || `unassigned-${index}`

    return {
      [key]: row.tenantCount,
      key,
      planName: row.planName || t('page.platformDashboard.planUnassigned'),
      tenantCount: row.tenantCount,
      color: CHART_COLORS[index % CHART_COLORS.length] ?? 'var(--chart-1)',
    }
  })
})

/** 环心租户总数 */
const totalTenants = computed(() => slices.value.reduce((sum, slice) => sum + slice.tenantCount, 0))

/** 图表配色与图例配置 */
const chartConfig = computed<ChartConfig>(() => Object.fromEntries(
  slices.value.map(slice => [
    slice.key,
    {
      label: slice.planName,
      color: slice.color,
    },
  ]),
))

/**
 * 读取分段颜色
 *
 * @param slice 单个套餐切片
 */
function sliceColor(slice: PlanSlice): string {
  return slice.color
}
</script>

<template>
  <DashboardWidgetCard
    class="h-full"
    :title="t('page.platformDashboard.widgetPlanShareTitle')"
    :loading="overviewQuery.isPending.value"
    :error="overviewQuery.isError.value"
    :error-message="t('page.platformDashboard.loadFailed')"
    :retrying="overviewQuery.isRefetching.value"
    :empty-text="slices.length === 0 ? t('page.platformDashboard.noPlanData') : undefined"
    @retry="overviewQuery.refetch()"
  >
    <ChartContainer
      :config="chartConfig"
      class="mx-auto aspect-auto h-64"
      role="img"
      :aria-label="t('page.platformDashboard.widgetPlanShareTitle')"
      :style="DONUT_CENTER_LABEL_STYLE"
    >
      <VisSingleContainer :duration="chartDuration" :data="slices" :margin="{ top: 8, bottom: 8 }">
        <VisDonut
          :value="(slice: PlanSlice) => slice.tenantCount"
          :color="sliceColor"
          :arc-width="28"
          :pad-angle="0.02"
          :corner-radius="4"
          :central-label="totalTenants.toLocaleString()"
          :central-sub-label="t('page.platformDashboard.tenants')"
        />
        <ChartTooltip
          :triggers="{
            [Donut.selectors.segment]: componentToString(chartConfig, ChartTooltipContent, { hideLabel: true })!,
          }"
        />
      </VisSingleContainer>
      <ChartLegendContent class="flex-wrap" />
    </ChartContainer>
  </DashboardWidgetCard>
</template>
