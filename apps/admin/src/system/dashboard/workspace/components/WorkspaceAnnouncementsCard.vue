<script setup lang="ts">
import type { DashboardWidgetProps } from '@panova/framework/plugin'
import type { WorkspaceDashboardAnnouncement } from '@panova/framework/service/api'
import { ArrowRight } from '@lucide/vue'
import { DashboardWidgetCard } from '@panova/framework/components/dashboard'
import { myMessagePath } from '@panova/framework/components/message'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { MY_MESSAGE_PERMISSION, ROUTE_PATH } from '@panova/framework/constants'
import { formatCompactDateTime } from '@panova/framework/lib/dayjs'
import { useAuthStore } from '@panova/framework/stores/auth'
import { PlainButton } from '@panova/ui/components/ui-ext/plain-button'
import { Button } from '@panova/ui/components/ui/button'
import { cn } from '@panova/ui/lib/cn'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useWorkspaceDashboardOverview } from '../composables/useWorkspaceDashboardOverview'

// 租户工作区最新可见公告列表卡片
defineOptions({ name: 'WorkspaceAnnouncementsCard' })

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

/** 最新可见公告列表 */
const announcements = computed<WorkspaceDashboardAnnouncement[]>(() => (
  overviewQuery.data.value?.announcements ?? []
))

/** 跳转到消息与公告中心 */
function goAnnouncements(): void {
  if (props.editing || !canOpenMessages.value)
    return
  void navigateInNamespace(ROUTE_PATH.MY_MESSAGE)
}

/**
 * 跳转到指定公告详情
 *
 * @param id 公告 ID
 */
function goAnnouncement(id: string): void {
  if (props.editing || !canOpenMessages.value)
    return
  void navigateInNamespace(myMessagePath('announcement', id))
}
</script>

<template>
  <DashboardWidgetCard
    :title="t('page.dashboard.workspace.announcementsTitle')"
    :loading="overviewQuery.isPending.value"
    :error="overviewQuery.isError.value"
    :error-message="t('page.dashboard.workspace.loadFailed')"
    :retrying="overviewQuery.isRefetching.value"
    @retry="overviewQuery.refetch()"
  >
    <template v-if="canOpenMessages" #actions>
      <Button variant="ghost" size="sm" @click="goAnnouncements">
        {{ t('page.dashboard.workspace.viewAll') }}
        <ArrowRight class="size-3.5" aria-hidden="true" />
      </Button>
    </template>

    <p v-if="announcements.length === 0" class="border-t pt-base text-description-muted">
      {{ t('page.dashboard.workspace.noAnnouncements') }}
    </p>
    <div v-else class="col divide-y border-t">
      <component
        :is="canOpenMessages ? PlainButton : 'div'"
        v-for="announcement in announcements"
        :key="announcement.id"
        :class="cn('row-between min-h-11 w-full gap-tight py-tight text-left', canOpenMessages && 'group')"
        @click="goAnnouncement(announcement.id)"
      >
        <span class="col min-w-0 flex-1 gap-0.5">
          <span class="line-clamp-2 text-sm font-medium group-hover:text-primary" :title="announcement.title">
            {{ announcement.title }}
          </span>
          <span v-if="announcement.top || !announcement.read" class="row flex-wrap gap-tight text-caption-muted">
            <span v-if="announcement.top">{{ t('page.dashboard.workspace.pinned') }}</span>
            <span v-if="!announcement.read" class="text-primary">{{ t('page.dashboard.workspace.unread') }}</span>
          </span>
        </span>
        <span class="shrink-0 text-caption-muted">
          {{ formatCompactDateTime(announcement.publishedAt) }}
        </span>
      </component>
    </div>
  </DashboardWidgetCard>
</template>
