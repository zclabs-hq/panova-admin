<script setup lang="ts">
import type { ChartConfig } from '@panova/ui/components/ui/chart'
import type { UseJobOverviewReturn } from '../composables/useJobOverview'
import type { OverviewDailyRow } from '../composables/useOverviewDailyTable'
import { FormDateRangePicker } from '@panova/framework/components/form'
import { InputGroupLabel } from '@panova/ui/components/ui-ext/input-group'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { ChartContainer, ChartCrosshair, ChartLegendContent, ChartTooltip, ChartTooltipContent, componentToString } from '@panova/ui/components/ui/chart'
import { InputGroup } from '@panova/ui/components/ui/input-group'
import { Skeleton } from '@panova/ui/components/ui/skeleton'
import { indexAccessor, pickTickIndexes } from '@panova/ui/lib/chart'
import { VisAxis, VisLine, VisXYContainer } from '@unovis/vue'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { OUTCOME_COLORS } from '../shared'

// 日期筛选与每日执行趋势图，图表高度随所在网格伸缩
defineOptions({ name: 'OverviewTrend' })

const props = defineProps<{
  /** 当前概览查询状态 */
  ctx: UseJobOverviewReturn
}>()

const { t } = useI18n()

/** 三条曲线的名称和颜色，同时供图例与悬浮提示使用 */
const trendConfig = computed<ChartConfig>(() => ({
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

/** 曲线绘制顺序，与 y 取值器和十字准线颜色一一对应 */
const seriesColors = [OUTCOME_COLORS.running, OUTCOME_COLORS.success, OUTCOME_COLORS.failure]

/**
 * 每日数量取值器，按运行、成功、失败排列
 * @param day 每日记录
 */
const seriesValues = [
  (day: OverviewDailyRow) => day.running,
  (day: OverviewDailyRow) => day.success,
  (day: OverviewDailyRow) => day.failure,
]

/** 纵轴至少到 1，避免全零时曲线贴边 */
const maximum = computed(() => Math.max(1, ...props.ctx.daily.value.flatMap(day => [
  day.running,
  day.success,
  day.failure,
])))

/** 横轴只在整数下标放日期，长范围时均匀抽取 */
const tickIndexes = computed(() => pickTickIndexes(props.ctx.daily.value.length))

/**
 * 横轴下标换成日期文本
 * @param index 每日记录的下标
 */
function formatDateTick(index: number) {
  return props.ctx.daily.value[index]?.date ?? ''
}
</script>

<template>
  <section class="display-card min-h-0 gap-base">
    <div class="row-between min-h-control flex-wrap gap-base">
      <h2 class="text-title">
        {{ t('page.job.trend') }}
      </h2>
      <div class="row-inline w-full flex-wrap gap-tight sm:w-auto">
        <InputGroup class="w-full sm:w-auto sm:min-w-64">
          <InputGroupLabel>{{ t('page.job.date') }}</InputGroupLabel>
          <FormDateRangePicker
            variant="group"
            value-kind="DATE"
            :model-value="props.ctx.range.value"
            :clearable="false"
            :aria-label="t('page.job.date')"
            :placeholder="t('fields.selectPlaceholder', { label: t('page.job.date') })"
            @update:model-value="props.ctx.handleRangeChange"
          />
        </InputGroup>
        <LoadingButton size="sm" :loading="props.ctx.loading.value" @click="props.ctx.refresh">
          {{ t('common.search') }}
        </LoadingButton>
      </div>
    </div>

    <Skeleton v-if="props.ctx.loading.value && !props.ctx.chart.value" class="min-h-32 w-full flex-1" aria-hidden="true" />
    <template v-else-if="props.ctx.chart.value && props.ctx.daily.value.length">
      <ChartContainer :config="trendConfig" class="aspect-auto h-auto flex-1" cursor :aria-label="t('page.job.trend')" role="img">
        <!-- 画布绝对定位，只填充剩余空间，避免 SVG 高度反过来撑高卡片 -->
        <div class="relative min-h-32 flex-1">
          <div class="absolute inset-0">
            <VisXYContainer :data="props.ctx.daily.value" :y-domain="[0, maximum]" :margin="{ left: 8, right: 16 }">
              <VisLine
                :x="indexAccessor"
                :y="seriesValues"
                :color="seriesColors"
                :line-width="2"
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
              <ChartCrosshair
                :template="componentToString(trendConfig, ChartTooltipContent, { labelKey: 'date' })"
                :x="indexAccessor"
                :y="seriesValues"
                :color="seriesColors"
              />
            </VisXYContainer>
          </div>
        </div>
        <ChartLegendContent />
      </ChartContainer>
      <ul class="sr-only">
        <li v-for="day in props.ctx.daily.value" :key="day.date">
          {{ day.date }}: {{ t('page.job.running') }} {{ day.running }}, {{ t('page.job.success') }} {{ day.success }}, {{ t('page.job.failed') }} {{ day.failure }}
        </li>
      </ul>
    </template>
    <p v-else-if="!props.ctx.hasError.value" class="text-description-muted">
      {{ t('common.empty') }}
    </p>
  </section>
</template>
