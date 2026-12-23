<script setup lang="ts">
import { PageMain } from '@panova/framework/components/page'
import OverviewDailyBreakdown from './components/OverviewDailyBreakdown.vue'
import OverviewFailure from './components/OverviewFailure.vue'
import OverviewMetrics from './components/OverviewMetrics.vue'
import OverviewOutcome from './components/OverviewOutcome.vue'
import OverviewTrend from './components/OverviewTrend.vue'
import { useJobOverview } from './composables/useJobOverview'

// 平台调度概览组合统计、趋势与错误状态，宽屏下与表格页一样固定在一屏内
defineOptions({ name: 'PlatformSystemJobOverview' })

/** 概览查询和日期范围 */
const ctx = useJobOverview()
</script>

<template>
  <!-- 宽屏固定一屏：趋势在上、每日明细在下，右侧结果占比贯穿两行；窄屏单列时退回页面滚动 -->
  <PageMain class="gap-tight overflow-y-auto xl:overflow-y-hidden">
    <OverviewFailure v-if="ctx.hasError.value" :ctx="ctx" />
    <template v-else>
      <OverviewMetrics :overview="ctx.overview.value" :loading="ctx.loading.value" />
      <div class="grid gap-tight xl:min-h-0 xl:flex-1 xl:grid-cols-3 xl:grid-rows-[minmax(0,3fr)_minmax(0,2fr)]">
        <OverviewTrend class="min-h-80 xl:col-span-2 xl:min-h-0" :ctx="ctx" />
        <OverviewOutcome class="min-h-80 xl:col-start-3 xl:row-span-2 xl:row-start-1 xl:min-h-0" :ctx="ctx" />
        <OverviewDailyBreakdown v-if="ctx.daily.value.length" class="h-80 xl:col-span-2 xl:h-auto" :daily="ctx.daily.value" />
      </div>
    </template>
  </PageMain>
</template>
