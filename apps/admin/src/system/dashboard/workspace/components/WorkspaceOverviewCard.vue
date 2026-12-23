<script setup lang="ts">
import type { DashboardWidgetProps } from '@panova/framework/plugin'
import { ArrowUpRight } from '@lucide/vue'
import { DashboardWidgetCard } from '@panova/framework/components/dashboard'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { MY_MESSAGE_PERMISSION, ROUTE_PATH } from '@panova/framework/constants'
import { formatDate } from '@panova/framework/lib/dayjs'
import { useAuthStore } from '@panova/framework/stores/auth'
import { PlainButton } from '@panova/ui/components/ui-ext/plain-button'
import { cn } from '@panova/ui/lib/cn'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useWorkspaceDashboardOverview } from '../composables/useWorkspaceDashboardOverview'

// 租户工作区顶部的个人与租户概览指标卡片
defineOptions({ name: 'WorkspaceOverviewCard' })

/** 工作台卡片容器传入的布局参数 */
const props = defineProps<DashboardWidgetProps>()

const { t } = useI18n()

const { navigateInNamespace } = useNavigation()

/** 当前登录身份，用于校验消息中心入口权限 */
const authStore = useAuthStore()

/** 当前身份是否有权访问个人消息中心 */
const canOpenMessages = computed(() => authStore.hasPerm(MY_MESSAGE_PERMISSION))

/** 共享租户工作台概览查询 */
const overviewQuery = useWorkspaceDashboardOverview()

interface WorkspaceStatTile {
  key: string
  label: string
  value: string
  hint: string
  path?: string
}

/** 租户概览与个人待处理数量四项指标 */
const stats = computed<WorkspaceStatTile[]>(() => {
  const overview = overviewQuery.data.value

  const expiryLabel = overview?.expiredDate
    ? t('page.dashboard.workspace.expireOn', {
        date: formatDate(overview.expiredDate),
      })
    : t('page.dashboard.workspace.neverExpire')

  return [
    {
      key: 'tenant',
      label: overview?.tenantName || t('page.dashboard.workspace.currentTenant'),
      value: overview?.planName || t('page.dashboard.workspace.defaultPlan'),
      hint: expiryLabel,
    },
    {
      key: 'messages',
      label: t('page.dashboard.workspace.unreadMessages'),
      value: (overview?.unreadMessageCount ?? 0).toLocaleString(),
      hint: t('page.dashboard.workspace.unreadMessagesHint'),
      path: canOpenMessages.value ? ROUTE_PATH.MY_MESSAGE : undefined,
    },
    {
      key: 'announcements',
      label: t('page.dashboard.workspace.unreadAnnouncements'),
      value: (overview?.unreadAnnouncementCount ?? 0).toLocaleString(),
      hint: t('page.dashboard.workspace.unreadAnnouncementsHint'),
      path: canOpenMessages.value ? ROUTE_PATH.MY_MESSAGE : undefined,
    },
    {
      key: 'tasks',
      label: t('page.dashboard.workspace.activeTasks'),
      value: (overview?.activeTaskCount ?? 0).toLocaleString(),
      hint: t('page.dashboard.workspace.activeTasksHint'),
    },
  ]
})

/**
 * 点击可跳转的指标卡片时进入对应业务页面
 *
 * @param path 目标页面路径
 */
function goStatTarget(path?: string): void {
  if (props.editing || !path)
    return
  void navigateInNamespace(path)
}
</script>

<template>
  <DashboardWidgetCard
    class="h-full"
    :title="t('page.dashboard.workspace.overviewTitle')"
    :loading="overviewQuery.isPending.value"
    :error="overviewQuery.isError.value"
    :error-message="t('page.dashboard.workspace.loadFailed')"
    :retrying="overviewQuery.isRefetching.value"
    @retry="overviewQuery.refetch()"
  >
    <div class="@container">
      <div class="grid grid-cols-2 gap-base border-t pt-base @xl:grid-cols-4">
        <component
          :is="stat.path ? PlainButton : 'div'"
          v-for="stat in stats"
          :key="stat.key"
          :class="cn('col min-w-0 items-start gap-tight text-left', stat.path && 'group rounded-sm')"
          @click="stat.path ? goStatTarget(stat.path) : undefined"
        >
          <span class="row w-full gap-1">
            <span class="min-w-0 text-description-muted group-hover:text-primary">
              {{ stat.label }}
            </span>
            <ArrowUpRight v-if="stat.path" class="size-3.5 shrink-0 text-muted-foreground group-hover:text-primary" aria-hidden="true" />
          </span>
          <span class="col w-full min-w-0 gap-0.5">
            <span class="truncate text-2xl leading-none font-semibold" :title="stat.key === 'tenant' ? stat.value : undefined">
              {{ stat.value }}
            </span>
            <span class="text-caption-muted">
              {{ stat.hint }}
            </span>
          </span>
        </component>
      </div>
    </div>
  </DashboardWidgetCard>
</template>
