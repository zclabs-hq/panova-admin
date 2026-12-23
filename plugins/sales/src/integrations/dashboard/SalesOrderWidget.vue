<script setup lang="ts">
import type { DashboardWidgetProps } from '@panova/framework/plugin'
import type { SalesOrderDailyTrendPoint } from '#/service/api'
import { ArrowUpRight } from '@lucide/vue'
import { DashboardWidgetCard } from '@panova/framework/components/dashboard'
import { useDict } from '@panova/framework/composables/useDict'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { Button } from '@panova/ui/components/ui/button'
import { cn } from '@panova/ui/lib/cn'
import { BADGE_BASE_CLASS } from '@panova/ui/lib/tone'
import { EMPTY_VALUE_PLACEHOLDER } from '@panova/utils/display'
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { SALES_TABLE_KEY } from '#/constants'
import { SALES_DICT_TYPE, SALES_ORDER_STATUS } from '#/enums'
import { fetchSalesOrderDashboardSummary } from '#/service/api'

// 工作台销售订单卡片，展示当前用户有权查看的订单统计
defineOptions({ name: 'SalesOrderWidget' })

/** 工作台卡片容器传入的布局参数 */
const props = defineProps<DashboardWidgetProps>()

const { t, locale } = useI18n()

const { navigateInNamespace } = useNavigation()

/** 销售订单工作台概览查询 */
const query = useQuery({
  queryKey: ['sales', 'dashboard-summary'],
  meta: { fieldPermissionTableKey: SALES_TABLE_KEY.WORKSPACE_SALES_ORDER },
  queryFn: ({ signal }) => fetchSalesOrderDashboardSummary({ signal }),
  staleTime: 30_000,
})

/** 订单状态字典，提供徽标颜色 */
const statusDict = useDict(SALES_DICT_TYPE.SALES_ORDER_STATUS)

/** 各状态订单数徽标 */
const statusBadges = computed<{ status: SALES_ORDER_STATUS, label: string }[]>(() => {
  const data = query.data.value

  if (!data)
    return []
  return [
    {
      status: SALES_ORDER_STATUS.DRAFT,
      label: t('page.sales.dashboard.statusDraft', { count: data.draftCount }),
    },
    {
      status: SALES_ORDER_STATUS.PENDING,
      label: t('page.sales.dashboard.statusPending', { count: data.pendingCount }),
    },
    {
      status: SALES_ORDER_STATUS.APPROVED,
      label: t('page.sales.dashboard.statusApproved', { count: data.approvedCount }),
    },
    {
      status: SALES_ORDER_STATUS.REJECTED,
      label: t('page.sales.dashboard.statusRejected', { count: data.rejectedCount }),
    },
  ]
})

/** 本月新建订单金额，无权查看时后端返回空值 */
const monthAmount = computed(() => query.data.value?.monthAmount ?? null)

/** 当前用户是否有权查看金额指标（无权查看时后端返回空值） */
const showAmount = computed(() => monthAmount.value != null)

/** 近 7 日趋势数据 */
const trendPoints = computed<SalesOrderDailyTrendPoint[]>(() => query.data.value?.recentTrend ?? [])

/** 近 7 日最大订单数，用于计算柱高比例 */
const maxDailyOrders = computed(() => Math.max(1, ...trendPoints.value.map(point => point.orderCount)))

/** 按当前语言格式化货币金额 */
const amountFormatter = computed(() => new Intl.NumberFormat(locale.value, {
  style: 'currency',
  currency: 'CNY',
  currencyDisplay: 'narrowSymbol',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
}))

/**
 * 格式化货币金额，空值或非有限数值时返回占位文本
 *
 * @param amount 金额数值
 * @returns 格式化后的金额文本
 */
function formatAmount(amount: Nullable<number>): string {
  if (amount == null || !Number.isFinite(amount)) {
    return EMPTY_VALUE_PLACEHOLDER
  }
  return amountFormatter.value.format(amount)
}

/**
 * 计算柱状条高度百分比
 *
 * @param count 当日订单数
 * @returns 百分比样式值
 */
function barHeightStyle(count: number): string {
  return `${(count / maxDailyOrders.value) * 100}%`
}

/** 跳转到销售订单列表页 */
function goOrderList() {
  if (props.editing)
    return
  void navigateInNamespace('/order/sales')
}
</script>

<template>
  <DashboardWidgetCard
    class="h-full"
    :title="t('page.sales.dashboard.title')"
    :loading="query.isPending.value"
    :error="query.isError.value"
    :error-message="t('page.sales.dashboard.loadFailed')"
    :retrying="query.isRefetching.value"
    @retry="query.refetch()"
  >
    <template #actions>
      <Button variant="ghost" size="sm" @click="goOrderList">
        {{ t('page.sales.dashboard.openOrders') }}
        <ArrowUpRight class="size-3.5" aria-hidden="true" />
      </Button>
    </template>

    <div v-if="query.data.value" class="@container col gap-base border-t pt-base">
      <dl class="grid grid-cols-2 gap-base" :class="showAmount ? '@sm:grid-cols-3' : ''">
        <div class="col min-w-0 gap-tight">
          <dt class="text-description-muted">
            {{ t('page.sales.dashboard.totalCount') }}
          </dt>
          <dd class="text-2xl leading-none font-semibold">
            {{ query.data.value.totalCount.toLocaleString(locale) }}
          </dd>
        </div>

        <div class="col min-w-0 gap-tight">
          <dt class="text-description-muted">
            {{ t('page.sales.dashboard.monthOrders') }}
          </dt>
          <dd class="text-2xl leading-none font-semibold">
            {{ query.data.value.monthOrderCount.toLocaleString(locale) }}
          </dd>
        </div>

        <div v-if="monthAmount != null" class="col-span-2 col min-w-0 gap-tight @sm:col-span-1">
          <dt class="text-description-muted">
            {{ t('page.sales.dashboard.monthAmount') }}
          </dt>
          <dd class="truncate text-2xl leading-none font-semibold" :title="formatAmount(monthAmount)">
            {{ formatAmount(monthAmount) }}
          </dd>
        </div>
      </dl>

      <div class="row flex-wrap gap-tight">
        <span
          v-for="badge in statusBadges"
          :key="badge.status"
          :class="cn(BADGE_BASE_CLASS, statusDict.colorClass(badge.status))"
        >
          {{ badge.label }}
        </span>
      </div>

      <div class="col gap-tight">
        <span class="text-caption-muted">{{ t('page.sales.dashboard.recentTrendTitle') }}</span>
        <p v-if="trendPoints.length === 0" class="text-description-muted">
          {{ t('common.empty') }}
        </p>
        <div
          v-else
          role="img"
          :aria-label="t('page.sales.dashboard.recentTrendAria')"
          class="grid h-24 grid-cols-7 items-end gap-1"
        >
          <div
            v-for="point in trendPoints"
            :key="point.date"
            class="col h-full min-w-0 items-center gap-1"
            :title="point.amount != null ? `${point.date}: ${point.orderCount} · ${formatAmount(point.amount)}` : `${point.date}: ${point.orderCount}`"
          >
            <span class="shrink-0 text-caption-muted">{{ point.orderCount }}</span>
            <div class="flex min-h-0 w-full flex-1 items-end justify-center border-b">
              <div v-if="point.orderCount > 0" class="w-full max-w-6 rounded-t bg-primary/80" :style="{ height: barHeightStyle(point.orderCount) }" />
            </div>
            <span class="shrink-0 text-caption-muted whitespace-nowrap">{{ point.date.slice(5) }}</span>
          </div>
        </div>
      </div>
    </div>
  </DashboardWidgetCard>
</template>
