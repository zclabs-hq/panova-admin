<script setup lang="ts">
import { RefreshCw } from '@lucide/vue'
import { LoadingBar, LoadingState } from '@panova/framework/components/feedback'
import { TENANT_QUOTA_TYPE } from '@panova/framework/enums'
import { formatDate } from '@panova/framework/lib/dayjs'
import { fetchTenantById } from '@panova/framework/service/api'
import { useAuthStore } from '@panova/framework/stores/auth'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { Button } from '@panova/ui/components/ui/button'
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { findQuotaField, formatTenantQuota } from '../utils/quota-values'
import TenantQuotaMeter from './TenantQuotaMeter.vue'

// 系统设置中的租户套餐概览，以实际用量为主，区分容量和月度发送额度
defineOptions({ name: 'TenantQuotaPanel' })

const { t } = useI18n()

/** 当前租户及查看权限 */
const auth = useAuthStore()

/** 只读取当前工作区的租户 */
const tenantId = computed(() => auth.workspace?.tenant?.id ?? '')

/** 套餐、有效期与用量使用同一份租户详情 */
const query = useQuery({
  queryKey: computed(() => ['tenant', 'detail', tenantId.value]),
  queryFn: () => fetchTenantById(tenantId.value),
  enabled: computed(() => auth.isTenantWorkspace && Boolean(tenantId.value) && auth.hasPerm('sys:tenant-usage:mine')),
})

/** 未设置到期日时为长期有效 */
const expiry = computed(() => query.data.value?.expiredDate
  ? formatDate(query.data.value.expiredDate)
  : t('tenantPlan.longTerm'))

/** 按统计周期分组，容量随当前资源变化，消息用量按月累计 */
const sections = computed(() => {
  const rows = query.data.value?.usage ?? []

  const monthly = new Set<string>([TENANT_QUOTA_TYPE.SMS_MONTHLY, TENANT_QUOTA_TYPE.EMAIL_MONTHLY])

  return [
    {
      key: 'capacity',
      title: t('tenantQuota.capacity'),
      rows: rows.filter(row => !monthly.has(row.code)),
    },
    {
      key: 'monthly',
      title: t('tenantQuota.monthly'),
      rows: rows.filter(row => monthly.has(row.code)),
    },
  ].filter(section => section.rows.length > 0)
})
</script>

<template>
  <section class="relative col gap-loose p-loose">
    <LoadingBar v-if="query.isFetching.value && query.data.value" />
    <header class="row-between gap-base">
      <div class="col min-w-0 gap-1">
        <h2 class="text-title-lg">
          {{ t('tenantQuota.overviewTitle') }}
        </h2>
        <p class="text-description-muted">
          {{ auth.workspace?.tenant?.name }}
        </p>
      </div>
      <ActionIconButton :label="t('tenantQuota.refresh')" :tight="false" :disabled="query.isFetching.value" @click="query.refetch()">
        <RefreshCw />
      </ActionIconButton>
    </header>

    <LoadingState v-if="query.isPending.value" kind="form" :rows="4" />
    <div v-else-if="query.isError.value" role="alert" class="row-between gap-base text-sm text-destructive">
      {{ t('tenantQuota.loadFailed') }}
      <Button size="sm" variant="outline" @click="query.refetch()">
        {{ t('common.retry') }}
      </Button>
    </div>
    <template v-else-if="query.data.value">
      <dl class="grid gap-loose rounded-lg bg-muted/40 p-base sm:grid-cols-2">
        <div class="col gap-tight">
          <dt class="text-label-muted">
            {{ t('tenantPlan.choose') }}
          </dt>
          <dd class="text-2xl font-bold">
            {{ query.data.value.planName || t('tenantQuota.noPlan') }}
          </dd>
        </div>
        <div class="col gap-tight sm:items-end">
          <dt class="text-label-muted">
            {{ t('tenantQuota.validUntil') }}
          </dt>
          <dd class="text-lg font-medium">
            {{ expiry }}
          </dd>
        </div>
      </dl>

      <section v-for="section in sections" :key="section.key" class="col gap-base">
        <h3 class="text-title-compact">
          {{ section.title }}
        </h3>
        <ul class="divide-y">
          <li v-for="row in section.rows" :key="row.code" class="grid gap-base py-base first:pt-0 last:pb-0 md:grid-cols-12 md:gap-loose">
            <div class="col gap-1 md:col-span-4">
              <span class="text-sm font-medium">{{ t(findQuotaField(row.code)?.labelKey ?? row.code) }}</span>
              <span v-if="row.period" class="text-caption-muted">{{ row.period }}</span>
              <span v-if="row.overridden" class="text-caption-muted">{{ t('tenantQuota.overridden') }}</span>
            </div>
            <TenantQuotaMeter :code="row.code" :used="row.used" :limit="row.limit" class="md:col-span-8">
              <template #summary="{ tone }">
                <div class="row-between gap-base">
                  <div class="flex flex-wrap items-baseline gap-tight">
                    <span class="text-2xl font-bold" :class="tone === 'destructive' ? 'text-destructive' : tone === 'warning' ? 'text-warning' : 'text-foreground'">{{ formatTenantQuota(t, row.code, row.used) }}</span>
                    <span class="text-caption-muted">{{ t('tenantQuota.used') }}</span>
                  </div>
                  <span class="shrink-0 text-caption-muted">{{ t('tenantQuota.limitValue', { value: formatTenantQuota(t, row.code, row.limit) }) }}</span>
                </div>
              </template>
            </TenantQuotaMeter>
          </li>
        </ul>
      </section>
      <p class="text-description-muted">
        {{ t('tenantQuota.readOnlyHint') }}
      </p>
    </template>
  </section>
</template>
