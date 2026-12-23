<script setup lang="ts">
import type { DashboardWidgetProps } from '@panova/framework/plugin'
import type { ChartConfig } from '@panova/ui/components/ui/chart'
import type { TenantGrowthPoint } from './shared'
import { ChartContainer, ChartCrosshair, ChartLegendContent, ChartTooltip, ChartTooltipContent, componentToString } from '@panova/ui/components/ui/chart'
import { createTickFormatter, indexAccessor } from '@panova/ui/lib/chart'
import { VisAxis, VisGroupedBar, VisXYContainer } from '@unovis/vue'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { mockTenantGrowth } from './shared'

// 最近 12 个月新增与流失租户的分组柱状图
defineOptions({ name: 'TenantGrowthChart' })

/** 工作台卡片容器传入的布局参数 */
defineProps<DashboardWidgetProps>()

const { t } = useI18n()

/** 示例数据在组件创建时生成一次 */
const points = mockTenantGrowth()

/** 横轴全部月份刻度 */
const tickValues = points.map((_, index) => index)

/** 新增与流失两组柱条的颜色 */
const barColors = ['var(--chart-1)', 'var(--chart-4)']

// 柱状图和十字准线按新增、流失的顺序读取租户数
const barValues = [
  (point: TenantGrowthPoint) => point.joined,
  (point: TenantGrowthPoint) => point.churned,
]

/** 两组柱条的名称和颜色 */
const growthConfig = computed<ChartConfig>(() => ({
  joined: {
    label: t('page.platformDashboard.joined'),
    color: barColors[0],
  },
  churned: {
    label: t('page.platformDashboard.churned'),
    color: barColors[1],
  },
}))

/** 横轴下标换成月份文本 */
const formatMonthTick = createTickFormatter(() => points, point => point.month.slice(5))
</script>

<template>
  <section class="display-card gap-base">
    <div class="col gap-1">
      <h3 class="text-title-lg">
        {{ t('page.platformDashboard.tenantGrowth') }}
      </h3>
      <p class="text-description-muted">
        {{ t('page.platformDashboard.tenantGrowthDesc') }}
      </p>
    </div>
    <ChartContainer :config="growthConfig" class="aspect-auto h-64" role="img" :aria-label="t('page.platformDashboard.tenantGrowth')">
      <VisXYContainer :data="points" :margin="{ left: 8, right: 8 }">
        <VisGroupedBar
          :x="indexAccessor"
          :y="barValues"
          :color="barColors"
          :rounded-corners="4"
          :bar-padding="0.2"
          :group-padding="0"
        />
        <VisAxis
          type="x"
          :tick-line="false"
          :domain-line="false"
          :grid-line="false"
          :tick-values="tickValues"
          :tick-format="formatMonthTick"
        />
        <VisAxis type="y" :num-ticks="4" :tick-line="false" :domain-line="false" />
        <ChartTooltip />
        <ChartCrosshair :template="componentToString(growthConfig, ChartTooltipContent, { labelKey: 'month' })" :x="indexAccessor" :y="barValues" color="transparent" />
      </VisXYContainer>
      <ChartLegendContent />
    </ChartContainer>
  </section>
</template>
