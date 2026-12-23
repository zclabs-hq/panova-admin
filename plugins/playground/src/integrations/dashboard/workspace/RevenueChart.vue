<script setup lang="ts">
import type { ChartConfig } from '@panova/ui/components/ui/chart'
import type { RevenuePoint } from './shared'
import { ChartContainer, ChartCrosshair, ChartTooltip, ChartTooltipContent, componentToString } from '@panova/ui/components/ui/chart'
import { createTickFormatter, indexAccessor } from '@panova/ui/lib/chart'
import { VisAxis, VisGroupedBar, VisXYContainer } from '@unovis/vue'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatMoneyTick, mockRevenue } from './shared'

// 最近 12 个月收入柱状图
defineOptions({ name: 'RevenueChart' })

const { t } = useI18n()

/** 示例数据在组件创建时生成一次 */
const points = mockRevenue()

/** 横轴全部月份刻度 */
const tickValues = points.map((_, index) => index)

/** 收入柱条的颜色 */
const barColor = 'var(--chart-1)'

/**
 * 柱状图和十字准线按同一规则读取收入
 * @param point 每月记录
 */
const revenueValue = (point: RevenuePoint) => point.revenue

/** 收入序列的名称和颜色 */
const revenueConfig = computed<ChartConfig>(() => ({
  revenue: {
    label: t('page.dashboard.revenue'),
    color: barColor,
  },
}))

/** 横轴下标换成月份文本 */
const formatMonthTick = createTickFormatter(() => points, point => point.month.slice(5))
</script>

<template>
  <ChartContainer :config="revenueConfig" class="aspect-auto h-64" role="img" :aria-label="t('page.dashboard.overview')">
    <VisXYContainer :data="points" :margin="{ left: 8, right: 8 }">
      <VisGroupedBar
        :x="indexAccessor"
        :y="revenueValue"
        :color="barColor"
        :rounded-corners="4"
        :bar-padding="0.25"
      />
      <VisAxis
        type="x"
        :tick-line="false"
        :domain-line="false"
        :grid-line="false"
        :tick-values="tickValues"
        :tick-format="formatMonthTick"
      />
      <VisAxis type="y" :num-ticks="4" :tick-line="false" :domain-line="false" :tick-format="formatMoneyTick" />
      <ChartTooltip />
      <ChartCrosshair :template="componentToString(revenueConfig, ChartTooltipContent, { labelKey: 'month' })" :x="indexAccessor" :y="revenueValue" color="transparent" />
    </VisXYContainer>
  </ChartContainer>
</template>
