<script setup lang="ts">
import type { DashboardWidgetProps } from '@panova/framework/plugin'
import type { TenantUsageResult } from '@panova/framework/service/api'
import { DashboardWidgetCard } from '@panova/framework/components/dashboard'
import { findQuotaField, formatTenantQuota, TenantQuotaMeter, UNLIMITED_QUOTA } from '@panova/framework/components/tenant-quota'
import { TONE_STYLES } from '@panova/ui/lib/tone'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useWorkspaceDashboardOverview } from '../composables/useWorkspaceDashboardOverview'

// 租户套餐资源配额与使用率进度条卡片
defineOptions({ name: 'WorkspaceQuotaCard' })

/** 工作台卡片容器传入的布局参数 */
defineProps<DashboardWidgetProps>()

const { t } = useI18n()

/** 共享租户工作台概览查询 */
const overviewQuery = useWorkspaceDashboardOverview()

/** 转换后的配额进度条目列表 */
const rows = computed(() => {
  const quotas: TenantUsageResult[] = overviewQuery.data.value?.quotas ?? []

  return quotas.map((row) => {
    const field = findQuotaField(row.code)

    const used = Math.max(0, row.used)

    const limit = row.limit < 0
      ? UNLIMITED_QUOTA
      : row.limit

    return {
      code: row.code,
      label: field?.labelKey
        ? t(field.labelKey)
        : row.code,
      used,
      limit,
      usageText: `${formatTenantQuota(t, row.code, used)} / ${formatTenantQuota(t, row.code, limit)}`,
    }
  })
})
</script>

<template>
  <DashboardWidgetCard
    class="h-full"
    :title="t('page.dashboard.workspace.quotaTitle')"
    :loading="overviewQuery.isPending.value"
    :error="overviewQuery.isError.value"
    :error-message="t('page.dashboard.workspace.loadFailed')"
    :retrying="overviewQuery.isRefetching.value"
    @retry="overviewQuery.refetch()"
  >
    <p v-if="rows.length === 0" class="border-t pt-base text-description-muted">
      {{ t('page.dashboard.workspace.noQuotaData') }}
    </p>
    <div v-else class="col gap-tight border-t pt-base">
      <TenantQuotaMeter
        v-for="row in rows"
        :key="row.code"
        :code="row.code"
        :used="row.used"
        :limit="row.limit"
        hide-exceeded-hint
      >
        <template #summary="{ tone }">
          <div class="row-between gap-tight">
            <span class="text-sm font-medium text-foreground">
              {{ row.label }}
            </span>
            <span class="shrink-0 text-caption-muted" :class="tone === 'primary' ? undefined : TONE_STYLES[tone].text">
              {{ row.usageText }}
            </span>
          </div>
        </template>
      </TenantQuotaMeter>
    </div>
  </DashboardWidgetCard>
</template>
