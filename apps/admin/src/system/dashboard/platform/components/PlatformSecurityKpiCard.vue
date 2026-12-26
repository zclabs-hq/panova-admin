<script setup lang="ts">
import type { DashboardWidgetProps } from '@panova/framework/plugin'
import { DashboardWidgetCard } from '@panova/framework/components/dashboard'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { usePlatformDashboardOverview } from '../composables/usePlatformDashboardOverview'
import PlatformKpiGrid from './PlatformKpiGrid.vue'

// 平台在线会话与今日登录、接口、异常数量卡片
defineOptions({ name: 'PlatformSecurityKpiCard' })

/** 工作台卡片容器传入的布局参数 */
defineProps<DashboardWidgetProps>()

const { t } = useI18n()

/** 共享平台概览查询 */
const overviewQuery = usePlatformDashboardOverview()

/** 在线会话与当日运行安全四项指标 */
const stats = computed(() => {
  const overview = overviewQuery.data.value

  const failures = overview?.todayLoginFailureCount ?? 0

  return [
    {
      key: 'sessions',
      label: t('page.platformDashboard.activeSessions'),
      value: (overview?.activeSessions ?? 0).toLocaleString(),
    },
    {
      key: 'logins',
      label: t('page.platformDashboard.todayLogins'),
      value: (overview?.todayLoginCount ?? 0).toLocaleString(),
      warning: failures > 0
        ? {
            value: failures.toLocaleString(),
            label: t('page.platformDashboard.todayLoginFailures', { count: failures }),
          }
        : undefined,
    },
    {
      key: 'apis',
      label: t('page.platformDashboard.todayApis'),
      value: (overview?.todayApiCount ?? 0).toLocaleString(),
    },
    {
      key: 'exceptions',
      label: t('page.platformDashboard.todayExceptions'),
      value: (overview?.todayExceptionCount ?? 0).toLocaleString(),
      toneClass: (overview?.todayExceptionCount ?? 0) > 0
        ? 'text-destructive'
        : undefined,
    },
  ]
})
</script>

<template>
  <DashboardWidgetCard
    class="h-full"
    :title="t('page.platformDashboard.widgetSecurityKpiTitle')"
    :loading="overviewQuery.isPending.value"
    :error="overviewQuery.isError.value"
    :error-message="t('page.platformDashboard.loadFailed')"
    :retrying="overviewQuery.isRefetching.value"
    @retry="overviewQuery.refetch()"
  >
    <PlatformKpiGrid :stats="stats" />
  </DashboardWidgetCard>
</template>
