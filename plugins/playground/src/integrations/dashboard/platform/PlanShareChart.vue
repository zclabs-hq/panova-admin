<script setup lang="ts">
import type { DashboardWidgetProps } from '@panova/framework/plugin'
import type { ChartConfig } from '@panova/ui/components/ui/chart'
import type { PlanSharePoint } from './shared'
import { ChartContainer, ChartLegendContent, ChartTooltip, ChartTooltipContent, componentToString } from '@panova/ui/components/ui/chart'
import { DONUT_CENTER_LABEL_STYLE } from '@panova/ui/lib/chart'
import { Donut } from '@unovis/ts'
import { VisDonut, VisSingleContainer } from '@unovis/vue'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { mockPlanShare, PLAN_COLORS } from './shared'

// 租户套餐分布环图
defineOptions({ name: 'PlanShareChart' })

/** 工作台卡片容器传入的布局参数 */
defineProps<DashboardWidgetProps>()

const { t } = useI18n()

/** 示例数据在组件创建时生成一次 */
const points = mockPlanShare()

/** 环心展示的租户总数 */
const total = points.reduce((sum, point) => sum + point.tenants, 0)

/** 四种套餐的名称和颜色 */
const planConfig = computed<ChartConfig>(() => Object.fromEntries(points.map(point => [
  point.plan,
  {
    label: t(`page.platformDashboard.plans.${point.plan}`),
    color: PLAN_COLORS[point.plan],
  },
])))

/**
 * 分段颜色跟随套餐
 * @param point 环图中的一段
 */
function planColor(point: PlanSharePoint) {
  return PLAN_COLORS[point.plan]
}
</script>

<template>
  <section class="display-card gap-base">
    <div class="col gap-1">
      <h3 class="text-title-lg">
        {{ t('page.platformDashboard.planShare') }}
      </h3>
      <p class="text-description-muted">
        {{ t('page.platformDashboard.planShareDesc') }}
      </p>
    </div>
    <ChartContainer
      :config="planConfig"
      class="mx-auto aspect-auto h-64"
      role="img"
      :aria-label="t('page.platformDashboard.planShare')"
      :style="DONUT_CENTER_LABEL_STYLE"
    >
      <VisSingleContainer :data="points" :margin="{ top: 8, bottom: 8 }">
        <VisDonut
          :value="(point: PlanSharePoint) => point.tenants"
          :color="planColor"
          :arc-width="28"
          :pad-angle="0.02"
          :corner-radius="4"
          :central-label="total.toLocaleString()"
          :central-sub-label="t('page.platformDashboard.tenants')"
        />
        <ChartTooltip
          :triggers="{
            [Donut.selectors.segment]: componentToString(planConfig, ChartTooltipContent, { hideLabel: true })!,
          }"
        />
      </VisSingleContainer>
      <ChartLegendContent class="flex-wrap" />
    </ChartContainer>
  </section>
</template>
