<script setup lang="ts">
import type { DashboardWidgetProps } from '@panova/framework/plugin'
import { useI18n } from 'vue-i18n'
import RevenueChart from './RevenueChart.vue'

// 租户工作区示例收入图表卡片
defineOptions({ name: 'WorkspaceSampleRevenueCard' })

/** 工作台卡片容器传入的布局参数 */
defineProps<DashboardWidgetProps>()

const { t } = useI18n()
</script>

<template>
  <div class="display-card gap-base">
    <div class="col gap-1">
      <h3 class="text-title-lg">
        {{ t('page.dashboard.overview') }}
      </h3>
      <p class="text-description-muted">
        {{ t('page.dashboard.overviewDesc') }}
      </p>
    </div>
    <RevenueChart />
  </div>
</template>
