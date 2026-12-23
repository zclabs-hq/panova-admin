<script setup lang="ts">
import type { DashboardWidgetProps } from '@panova/framework/plugin'
import type { Component } from 'vue'
import type { PlatformMetricKey } from './shared'
import { Activity, BuildingComplex, Users, Webhook } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { PLATFORM_METRICS } from './shared'

// 平台概览指标卡片
defineOptions({ name: 'DashboardMetrics' })

/** 工作台卡片容器传入的布局参数 */
defineProps<DashboardWidgetProps>()

const { t } = useI18n()

/** 每项指标对应的图标 */
const METRIC_ICONS: Record<PlatformMetricKey, Component> = {
  tenantTotal: BuildingComplex,
  activeTenants: Activity,
  platformUsers: Users,
  apiCallsToday: Webhook,
}
</script>

<template>
  <div class="@container">
    <div class="grid grid-cols-2 gap-tight @lg:grid-cols-4">
      <div v-for="metric in PLATFORM_METRICS" :key="metric.key" class="display-card gap-tight">
        <div class="row-between">
          <p class="text-description-muted font-medium">
            {{ t(`page.platformDashboard.${metric.key}`) }}
          </p>
          <component :is="METRIC_ICONS[metric.key]" class="size-5 text-muted-foreground" aria-hidden="true" />
        </div>
        <div class="col gap-1">
          <p class="text-2xl font-bold text-card-foreground">
            {{ metric.value }}
          </p>
          <p class="text-caption-muted">
            {{ t('page.platformDashboard.vsLastMonth', { value: metric.change }) }}
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
