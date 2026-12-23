<script setup lang="ts">
import type { ChartConfig } from '@panova/ui/components/ui/chart'
import type { MonitorTrendTilePoint } from '../shared'
import { ChartContainer, ChartCrosshair, ChartTooltip, ChartTooltipContent, componentToString } from '@panova/ui/components/ui/chart'
import { indexAccessor, pickTickIndexes } from '@panova/ui/lib/chart'
import { cn } from '@panova/ui/lib/cn'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { useViewport } from '@panova/utils/composables/useViewport'
import { VisArea, VisAxis, VisLine, VisXYContainer } from '@unovis/vue'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { getUsageSeverity, getUsageToneClass } from '../shared'

// 单项指标的当前值和趋势
defineOptions({ name: 'MonitorTrendTile' })

const props = defineProps<{
  /** 指标名称 */
  title: string
  /** 标题右侧的补充数据 */
  caption: string
  /** 当前值 */
  value: string
  /** 使用率类指标的百分比，用于显示告警，其他指标为空 */
  percent: number | null
  /** 趋势点 */
  points: MonitorTrendTilePoint[]
  /** 纵轴上限 */
  ceiling: number
}>()

const { t } = useI18n()

/** 手机上不画坐标轴，把高度留给曲线 */
const { isMobile } = useViewport()

/** 曲线颜色 */
const LINE_COLOR = 'var(--chart-2)'

/** 面积颜色 */
const AREA_COLOR = 'var(--chart-1)'

/** 横轴最多显示的时间数 */
const MAX_TICKS = 3

/** 至少两个点才能连成线 */
const hasTrend = computed(() => props.points.length >= 2)

/** 悬浮提示的名称和颜色 */
const chartConfig = computed<ChartConfig>(() => ({
  value: {
    label: props.title,
    color: LINE_COLOR,
  },
}))

/** 横轴刻度下标 */
const tickIndexes = computed(() => pickTickIndexes(props.points.length, MAX_TICKS))

/** 24 小时窗口各刻度是否跨越零点，跨天时保留月日，同一天内只显示时分 */
const spansMultipleDays = computed(() => {
  if (!props.points.some(point => point.time.includes(' ')))
    return false

  const dates = tickIndexes.value
    .map(index => props.points[index]?.time.slice(0, 5))
    .filter(Boolean)

  return new Set(dates).size > 1
})

/** 刻度精确到分钟会重复时改为精确到秒，刷新间隔短、采样时间不长时出现 */
const tickLength = computed(() => {
  const minutes = tickIndexes.value.map(index => props.points[index]?.time.slice(0, 5))

  return new Set(minutes).size < minutes.length
    ? 8
    : 5
})

/** 使用率偏高时显示的状态 */
const severity = computed(() => getUsageSeverity(props.percent))

/**
 * 缺失的点不画，曲线在此断开
 * @param point 趋势点
 */
function valueAccessor(point: MonitorTrendTilePoint) {
  return point.value ?? undefined
}

/**
 * 横轴刻度文字，默认精确到分钟；带月日时同日省略日期，跨天保留日期
 * @param index 趋势点下标
 */
function formatTick(index: number) {
  const time = props.points[index]?.time ?? ''

  if (!time)
    return ''
  if (time.includes(' ')) {
    return spansMultipleDays.value
      ? time
      : time.slice(6)
  }
  return time.slice(0, tickLength.value)
}
</script>

<template>
  <section class="col min-h-40 min-w-0 gap-tight">
    <div class="row-between flex-wrap gap-x-tight gap-y-1">
      <h3 class="text-title-compact">
        {{ props.title }}
      </h3>
      <span class="text-caption-muted" :title="props.caption">{{ props.caption }}</span>
    </div>
    <div class="row gap-tight">
      <strong :class="cn('text-2xl font-semibold', getUsageToneClass(props.percent))">{{ props.value }}</strong>
      <span
        v-if="severity !== 'ok'"
        :class="[BADGE_BASE_CLASS, severity === 'bad' ? TONE_CLASS.destructive : TONE_CLASS.warning]"
      >
        {{ t(`page.system.monitor.severity.${severity}`) }}
      </span>
    </div>

    <ChartContainer
      v-if="hasTrend"
      :config="chartConfig"
      class="aspect-auto h-auto min-h-0 flex-1"
      cursor
      role="img"
      :aria-label="props.title"
    >
      <!-- 画布绝对定位，只填充剩余空间，避免 SVG 高度反过来撑高卡片 -->
      <div class="relative min-h-20 flex-1">
        <div class="absolute inset-0">
          <VisXYContainer :data="props.points" :y-domain="[0, props.ceiling]" :margin="{ left: 4, right: 8 }">
            <VisArea :x="indexAccessor" :y="valueAccessor" :color="AREA_COLOR" :opacity="0.15" />
            <VisLine :x="indexAccessor" :y="valueAccessor" :color="LINE_COLOR" :line-width="1.5" />
            <template v-if="!isMobile">
              <VisAxis
                type="x"
                :tick-line="false"
                :domain-line="false"
                :grid-line="false"
                :tick-values="tickIndexes"
                :tick-format="formatTick"
              />
              <VisAxis type="y" :num-ticks="2" :tick-line="false" :domain-line="false" />
            </template>
            <ChartTooltip />
            <ChartCrosshair
              :template="componentToString(chartConfig, ChartTooltipContent, { labelKey: 'time' })"
              :x="indexAccessor"
              :y="valueAccessor"
              :color="LINE_COLOR"
            />
          </VisXYContainer>
        </div>
      </div>
    </ChartContainer>
    <div v-else class="state-fill-muted min-h-16 rounded-md bg-muted p-tight text-center">
      {{ t('page.system.monitor.sampling') }}
    </div>
  </section>
</template>
