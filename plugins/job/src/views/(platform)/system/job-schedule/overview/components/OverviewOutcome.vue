<script setup lang="ts">
import type { ChartConfig } from '@panova/ui/components/ui/chart'
import type { UseJobOverviewReturn } from '../composables/useJobOverview'
import type { JobOutcome } from '../shared'
import { ChartContainer, ChartTooltip, ChartTooltipContent, componentToString } from '@panova/ui/components/ui/chart'
import { Skeleton } from '@panova/ui/components/ui/skeleton'
import { Donut } from '@unovis/ts'
import { VisDonut, VisSingleContainer } from '@unovis/vue'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { OUTCOME_COLORS, OUTCOME_DOT_CLASSES } from '../shared'

// 查询范围内运行、成功、失败次数的占比环图
defineOptions({ name: 'OverviewOutcome' })

/** 与趋势图共用同一次查询的合计值 */
const props = defineProps<{
  /** 当前概览查询状态 */
  ctx: UseJobOverviewReturn
}>()

const { t } = useI18n()

/** 环图的一段；以状态名重复存一份次数，悬浮提示按配置键取值 */
type OutcomeSlice = { outcome: JobOutcome, count: number } & Partial<Record<JobOutcome, number>>

/** 三种状态的名称和颜色 */
const outcomeConfig = computed<ChartConfig>(() => ({
  running: {
    label: t('page.job.running'),
    color: OUTCOME_COLORS.running,
  },
  success: {
    label: t('page.job.success'),
    color: OUTCOME_COLORS.success,
  },
  failure: {
    label: t('page.job.failed'),
    color: OUTCOME_COLORS.failure,
  },
}))

/** 环图从成功开始顺时针排列 */
const OUTCOME_ORDER: JobOutcome[] = ['success', 'failure', 'running']

/** 按接口返回的合计值拼出环图分段 */
const slices = computed<OutcomeSlice[]>(() => {
  const chart = props.ctx.chart.value

  if (!chart)
    return []

  const totals: Record<JobOutcome, number> = {
    success: chart.triggerCountSucTotal,
    failure: chart.triggerCountFailTotal,
    running: chart.triggerCountRunningTotal,
  }

  return OUTCOME_ORDER.map(outcome => ({ outcome, count: totals[outcome], [outcome]: totals[outcome] }))
})

/**
 * 分段颜色跟随状态
 * @param slice 环图中的一段
 */
function sliceColor(slice: OutcomeSlice) {
  return OUTCOME_COLORS[slice.outcome]
}

/** 环心展示的执行总次数 */
const total = computed(() => slices.value.reduce((sum, slice) => sum + slice.count, 0))

/** 环图下方的状态明细：名称、次数和占比 */
const rows = computed(() => slices.value.map(slice => ({
  outcome: slice.outcome,
  label: String(outcomeConfig.value[slice.outcome]?.label ?? ''),
  count: slice.count,
  percent: total.value > 0
    ? `${(slice.count / total.value * 100).toFixed(1)}%`
    : '0%',
})))
</script>

<template>
  <section class="display-card min-h-0 gap-base">
    <div class="row min-h-control">
      <h2 class="text-title">
        {{ t('page.job.outcomeShare') }}
      </h2>
    </div>
    <Skeleton v-if="props.ctx.loading.value && !props.ctx.chart.value" class="min-h-48 w-full flex-1" aria-hidden="true" />
    <template v-else-if="total > 0">
      <ChartContainer
        :config="outcomeConfig"
        class="aspect-auto h-auto flex-1"
        role="img"
        :aria-label="t('page.job.outcomeShare')"
        :style="{
          '--vis-donut-central-label-font-size': 'var(--text-2xl)',
          '--vis-donut-central-label-font-weight': 'var(--font-weight-bold)',
          '--vis-donut-central-label-text-color': 'var(--foreground)',
          '--vis-donut-central-sub-label-text-color': 'var(--muted-foreground)',
        }"
      >
        <!-- 画布绝对定位，只填充剩余空间，避免 SVG 高度反过来撑高卡片 -->
        <div class="relative min-h-48 flex-1">
          <div class="absolute inset-0">
            <VisSingleContainer :data="slices" :margin="{ top: 8, bottom: 8 }">
              <VisDonut
                :value="(slice: OutcomeSlice) => slice.count"
                :color="sliceColor"
                :arc-width="24"
                :pad-angle="0.02"
                :corner-radius="4"
                :central-label="total.toLocaleString()"
                :central-sub-label="t('page.job.outcomeTotal')"
              />
              <ChartTooltip
                :triggers="{
                  [Donut.selectors.segment]: componentToString(outcomeConfig, ChartTooltipContent, { hideLabel: true })!,
                }"
              />
            </VisSingleContainer>
          </div>
        </div>
      </ChartContainer>
      <ul class="col divide-y border-t text-sm">
        <li v-for="row in rows" :key="row.outcome" class="row-between gap-base py-tight">
          <span class="row-inline gap-tight text-muted-foreground">
            <span class="size-2 shrink-0 rounded-xs" :class="OUTCOME_DOT_CLASSES[row.outcome]" aria-hidden="true" />
            {{ row.label }}
          </span>
          <span class="row-inline gap-base">
            <span class="font-medium text-foreground">{{ row.count.toLocaleString() }}</span>
            <span class="w-14 text-right text-muted-foreground">{{ row.percent }}</span>
          </span>
        </li>
      </ul>
    </template>
    <p v-else-if="!props.ctx.hasError.value" class="text-description-muted">
      {{ t('common.empty') }}
    </p>
  </section>
</template>
