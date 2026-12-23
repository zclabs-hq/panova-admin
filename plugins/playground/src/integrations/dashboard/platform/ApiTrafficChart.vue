<script setup lang="ts">
import type { DashboardWidgetProps } from '@panova/framework/plugin'
import type { ChartConfig } from '@panova/ui/components/ui/chart'
import type { ApiTrafficPoint } from './shared'
import { ChartContainer, ChartCrosshair, ChartLegendContent, ChartTooltip, ChartTooltipContent, componentToString } from '@panova/ui/components/ui/chart'
import { createTickFormatter, formatCompact, indexAccessor, pickTickIndexes } from '@panova/ui/lib/chart'
import { VisArea, VisAxis, VisLine, VisXYContainer } from '@unovis/vue'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { mockApiTraffic } from './shared'

// 最近 14 天查询与写入调用的堆叠面积图
defineOptions({ name: 'ApiTrafficChart' })

/** 工作台卡片容器传入的布局参数 */
defineProps<DashboardWidgetProps>()

const { t } = useI18n()

/** 示例数据在组件创建时生成一次 */
const points = mockApiTraffic()

/** 查询在下、写入叠在上方 */
const areaColors = ['var(--chart-1)', 'var(--chart-4)']

// 两条线分别显示查询次数和读写总次数，十字准线使用相同的数据
const lineValues = [
  (point: ApiTrafficPoint) => point.reads,
  (point: ApiTrafficPoint) => point.reads + point.writes,
]

/** 两条曲线的名称和颜色 */
const trafficConfig = computed<ChartConfig>(() => ({
  reads: {
    label: t('page.platformDashboard.reads'),
    color: areaColors[0],
  },
  writes: {
    label: t('page.platformDashboard.writes'),
    color: areaColors[1],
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
        {{ t('page.platformDashboard.apiTraffic') }}
      </h3>
      <p class="text-description-muted">
        {{ t('page.platformDashboard.apiTrafficDesc') }}
      </p>
    </div>
    <ChartContainer :config="trafficConfig" class="aspect-auto h-64" cursor role="img" :aria-label="t('page.platformDashboard.apiTraffic')">
      <VisXYContainer :data="points" :margin="{ left: 8, right: 16 }">
        <VisArea
          :x="indexAccessor"
          :y="[(point: ApiTrafficPoint) => point.reads, (point: ApiTrafficPoint) => point.writes]"
          :color="areaColors"
          :opacity="0.25"
        />
        <VisLine
          :x="indexAccessor"
          :y="lineValues"
          :color="areaColors"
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
        <ChartCrosshair :template="componentToString(trafficConfig, ChartTooltipContent, { labelKey: 'date' })" :x="indexAccessor" :y="lineValues" :color="areaColors" />
      </VisXYContainer>
      <ChartLegendContent />
    </ChartContainer>
  </section>
</template>
