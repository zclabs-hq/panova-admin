<script setup lang="ts">
import type { JobOverviewResult } from '#/service/api'
import { Skeleton } from '@panova/ui/components/ui/skeleton'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 调度数量统计卡片
defineOptions({ name: 'OverviewMetrics' })

const props = defineProps<{
  /** 成功读取的统计，未完成查询时为空 */
  overview: JobOverviewResult | null
  /** 正在查询统计 */
  loading: boolean
}>()

const { t } = useI18n()

/** 只用真实返回值生成指标，不以零代替请求失败 */
const metrics = computed(() => {
  const overview = props.overview

  if (!overview)
    return []

  return [
    {
      key: 'tasks',
      label: t('page.job.taskCount'),
      value: overview.jobInfoCount,
    },
    {
      key: 'logs',
      label: t('page.job.logCount'),
      value: overview.jobLogCount,
    },
    {
      key: 'success',
      label: t('page.job.successCount'),
      value: overview.jobLogSuccessCount,
    },
    {
      key: 'executors',
      label: t('page.job.executorCount'),
      value: overview.executorCount,
    },
  ]
})
</script>

<template>
  <div class="grid grid-cols-2 gap-tight xl:grid-cols-4">
    <section v-for="metric in metrics" :key="metric.key" class="display-card gap-tight">
      <h2 class="text-description-muted">
        {{ metric.label }}
      </h2>
      <strong class="text-2xl">{{ metric.value }}</strong>
    </section>
    <section v-for="index in props.loading && !props.overview ? 4 : 0" :key="index" class="display-card gap-tight" aria-hidden="true">
      <Skeleton class="h-4 w-24" />
      <Skeleton class="h-8 w-16" />
    </section>
  </div>
</template>
