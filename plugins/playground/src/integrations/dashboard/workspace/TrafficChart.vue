<script setup lang="ts">
import type { DashboardWidgetProps } from '@panova/framework/plugin'
import type { ChartConfig } from '@panova/ui/components/ui/chart'
import type { TrafficPoint } from './shared'
import { ChartContainer, ChartCrosshair, ChartLegendContent, ChartTooltip, ChartTooltipContent, componentToString } from '@panova/ui/components/ui/chart'
import { createTickFormatter, indexAccessor, pickTickIndexes } from '@panova/ui/lib/chart'
import { VisArea, VisAxis, VisLine, VisXYContainer } from '@unovis/vue'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { mockTraffic } from './shared'

// 最近 30 天访客与下单面积图
defineOptions({ name: 'TrafficChart' })

/** 工作台卡片容器传入的布局参数 */
defineProps<DashboardWidgetProps>()

const { t } = useI18n()

/** 示例数据在组件创建时生成一次 */
const points = mockTraffic()

/** 访客与下单两条曲线的颜色 */
const seriesColors = ['var(--chart-1)', 'var(--chart-3)']

// 按图例顺序读取访客数和下单数
const seriesValues = [
  (point: TrafficPoint) => point.visitors,
  (point: TrafficPoint) => point.orders,
]

/** 两条曲线的名称和颜色 */
const trafficConfig = computed<ChartConfig>(() => ({
  visitors: {
    label: t('page.dashboard.visitors'),
    color: seriesColors[0],
  },
  orders: {
    label: t('page.dashboard.orders'),
    color: seriesColors[1],
  },
}))

/** 横轴最多 7 个日期 */
const tickIndexes = pickTickIndexes(points.length)

/** 横轴下标换成日期文本 */
const formatDateTick = createTickFormatter(() => points, point => point.date)
</script>

<template>
  <section class="display-card gap-base">
    <div class="col gap-1">
      <h3 class="text-title-lg">
        {{ t('page.dashboard.trafficTitle') }}
      </h3>
      <p class="text-description-muted">
        {{ t('page.dashboard.trafficDesc') }}
      </p>
    </div>
    <ChartContainer :config="trafficConfig" class="aspect-auto h-64" cursor role="img" :aria-label="t('page.dashboard.trafficTitle')">
      <VisXYContainer :data="points" :margin="{ left: 8, right: 16 }">
        <VisArea
          v-for="(value, index) in seriesValues"
          :key="index"
          :x="indexAccessor"
          :y="value"
          :color="seriesColors[index]"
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
        <VisAxis type="y" :num-ticks="4" :tick-line="false" :domain-line="false" />
        <ChartTooltip />
        <ChartCrosshair :template="componentToString(trafficConfig, ChartTooltipContent, { labelKey: 'date' })" :x="indexAccessor" :y="seriesValues" :color="seriesColors" />
      </VisXYContainer>
      <ChartLegendContent />
    </ChartContainer>
  </section>
</template>
