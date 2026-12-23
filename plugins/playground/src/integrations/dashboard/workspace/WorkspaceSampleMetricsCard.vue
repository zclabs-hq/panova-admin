<script setup lang="ts">
import type { DashboardWidgetProps } from '@panova/framework/plugin'
import { DashboardWidgetCard } from '@panova/framework/components/dashboard'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 租户工作区示例指标卡片
defineOptions({ name: 'WorkspaceSampleMetricsCard' })

/** 工作台卡片容器传入的布局参数 */
defineProps<DashboardWidgetProps>()

const { t } = useI18n()

interface SampleMetric {
  title: string
  value: string
  description: string
}

/** 示例指标数据 */
const stats = computed<SampleMetric[]>(() => [
  {
    title: t('page.dashboard.totalRevenue'),
    value: '¥452,318.90',
    description: t('page.dashboard.vsLastMonth', { value: '+20.1%' }),
  },
  {
    title: t('page.dashboard.subscribers'),
    value: '+2,350',
    description: t('page.dashboard.vsLastMonth', { value: '+180.1%' }),
  },
  {
    title: t('page.dashboard.sales'),
    value: '+12,234',
    description: t('page.dashboard.vsLastMonth', { value: '+19%' }),
  },
  {
    title: t('page.dashboard.activeUsers'),
    value: '+573',
    description: t('page.dashboard.vsLastHour', { value: '+201' }),
  },
])
</script>

<template>
  <DashboardWidgetCard :title="t('page.dashboard.sampleMetricsTitle')">
    <div class="@container">
      <dl class="grid grid-cols-2 gap-base border-t pt-base @xl:grid-cols-4">
        <div v-for="stat in stats" :key="stat.title" class="col min-w-0 gap-tight">
          <dt class="text-description-muted">
            {{ stat.title }}
          </dt>
          <dd class="col gap-0.5">
            <span class="truncate text-2xl leading-none font-semibold" :title="stat.value">
              {{ stat.value }}
            </span>
            <span class="text-caption-muted">{{ stat.description }}</span>
          </dd>
        </div>
      </dl>
    </div>
  </DashboardWidgetCard>
</template>
