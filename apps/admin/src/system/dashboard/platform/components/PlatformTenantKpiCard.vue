<script setup lang="ts">
import type { DashboardWidgetProps } from '@panova/framework/plugin'
import { DashboardWidgetCard } from '@panova/framework/components/dashboard'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { usePlatformDashboardOverview } from '../composables/usePlatformDashboardOverview'
import PlatformKpiGrid from './PlatformKpiGrid.vue'

// 平台租户状态指标卡片
defineOptions({ name: 'PlatformTenantKpiCard' })

/** 工作台卡片容器传入的布局参数 */
defineProps<DashboardWidgetProps>()

const { t } = useI18n()

/** 共享平台概览查询 */
const overviewQuery = usePlatformDashboardOverview()

/** 租户状态四项指标 */
const stats = computed(() => {
  const overview = overviewQuery.data.value

  return [
    {
      key: 'total',
      label: t('page.platformDashboard.realTotalTenants'),
      value: (overview?.totalTenants ?? 0).toLocaleString(),
    },
    {
      key: 'active',
      label: t('page.platformDashboard.realActiveTenants'),
      value: (overview?.activeTenants ?? 0).toLocaleString(),
    },
    {
      key: 'expiring',
      label: t('page.platformDashboard.realExpiringTenants'),
      value: (overview?.expiringSoonTenants ?? 0).toLocaleString(),
      toneClass: (overview?.expiringSoonTenants ?? 0) > 0
        ? 'text-warning'
        : undefined,
    },
    {
      key: 'disabled',
      label: t('page.platformDashboard.realDisabledTenants'),
      value: (overview?.disabledOrExpiredTenants ?? 0).toLocaleString(),
    },
  ]
})
</script>

<template>
  <DashboardWidgetCard
    class="h-full"
    :title="t('page.platformDashboard.widgetTenantKpiTitle')"
    :loading="overviewQuery.isPending.value"
    :error="overviewQuery.isError.value"
    :error-message="t('page.platformDashboard.loadFailed')"
    :retrying="overviewQuery.isRefetching.value"
    @retry="overviewQuery.refetch()"
  >
    <PlatformKpiGrid :stats="stats" />
  </DashboardWidgetCard>
</template>
