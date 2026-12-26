<script setup lang="ts">
import type { DashboardWidgetProps } from '@panova/framework/plugin'
import type { WorkspaceDashboardLoginRecord, WorkspaceDashboardRecentTask } from '@panova/framework/service/api'
import { TriangleExclamationPoint } from '@lucide/vue'
import { DashboardWidgetCard } from '@panova/framework/components/dashboard'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE } from '@panova/framework/enums'
import { formatCompactDateTime } from '@panova/framework/lib/dayjs'
import { NoticeBar } from '@panova/ui/components/ui-ext/notice-bar'
import { cn } from '@panova/ui/lib/cn'
import { BADGE_BASE_CLASS } from '@panova/ui/lib/tone'
import { formatIpRegion, toDisplayText } from '@panova/utils/display'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useWorkspaceDashboardOverview } from '../composables/useWorkspaceDashboardOverview'

// 租户工作区近期登录安全记录、密码到期提示与近期后台任务卡片
defineOptions({ name: 'WorkspaceSecurityCard' })

/** 工作台卡片容器传入的布局参数 */
defineProps<DashboardWidgetProps>()

const { t } = useI18n()

/** 登录结果字典，提供文案和徽标颜色 */
const resultDict = useDict(DICT_TYPE.LOG_RESULT)

/** 登录设备字典 */
const deviceDict = useDict(DICT_TYPE.LOGIN_DEVICE)

/** 后台任务状态字典，提供文案和徽标颜色 */
const taskStatusDict = useDict(DICT_TYPE.TASK_STATUS)

/** 共享租户工作台概览查询 */
const overviewQuery = useWorkspaceDashboardOverview()

/** 最近登录安全记录 */
const logins = computed<WorkspaceDashboardLoginRecord[]>(() => (
  overviewQuery.data.value?.recentLogins ?? []
))

/** 近期后台任务 */
const recentTasks = computed<WorkspaceDashboardRecentTask[]>(() => (
  overviewQuery.data.value?.recentTasks ?? []
))

/** 当前用户密码到期安全状态 */
const passwordSecurity = computed(() => overviewQuery.data.value?.passwordSecurity ?? null)
</script>

<template>
  <DashboardWidgetCard
    :title="t('page.dashboard.workspace.securityTitle')"
    :loading="overviewQuery.isPending.value"
    :error="overviewQuery.isError.value"
    :error-message="t('page.dashboard.workspace.loadFailed')"
    :retrying="overviewQuery.isRefetching.value"
    @retry="overviewQuery.refetch()"
  >
    <div class="@container col gap-tight border-t">
      <NoticeBar
        v-if="passwordSecurity?.expired || passwordSecurity?.expiring"
        tone="destructive"
        class="mt-tight row gap-tight"
      >
        <TriangleExclamationPoint class="size-4 shrink-0" aria-hidden="true" />
        <p class="text-sm">
          {{
            passwordSecurity.expired
              ? t('page.dashboard.workspace.passwordExpired')
              : t('page.dashboard.workspace.passwordExpiring', { days: passwordSecurity.daysRemaining ?? 0 })
          }}
        </p>
      </NoticeBar>

      <p
        v-if="logins.length === 0 && recentTasks.length === 0"
        class="pt-base text-description-muted"
      >
        {{ t('page.dashboard.workspace.noSecurityRecords') }}
      </p>

      <div v-if="logins.length > 0" class="col divide-y">
        <div
          v-for="(record, index) in logins"
          :key="`${record.occurredAt ?? 'unknown'}-${index}`"
          class="row-between gap-tight py-tight"
        >
          <div class="col min-w-0 flex-1 gap-0.5 @md:grid @md:grid-cols-2 @md:items-center @md:gap-tight">
            <span class="truncate text-sm font-medium">
              {{ toDisplayText(record.clientIp) }}
              <span v-if="record.clientRegion" class="text-caption-muted">
                ({{ formatIpRegion(record.clientRegion) }})
              </span>
            </span>
            <span class="truncate text-caption-muted">
              {{ deviceDict.label(record.loginDevice) }} · {{ formatCompactDateTime(record.occurredAt) }}
            </span>
          </div>
          <span :class="cn(BADGE_BASE_CLASS, 'shrink-0', resultDict.colorClass(record.result))">
            {{ resultDict.label(record.result) }}
          </span>
        </div>
      </div>

      <div v-if="recentTasks.length > 0" class="col" :class="logins.length > 0 ? 'border-t pt-tight' : 'pt-base'">
        <p class="text-label-muted">
          {{ t('page.dashboard.workspace.recentTasksHeading') }}
        </p>
        <div class="col divide-y">
          <div
            v-for="task in recentTasks"
            :key="task.id"
            class="row-between gap-tight py-tight"
          >
            <span class="truncate text-sm">
              {{ task.typeName }}
            </span>
            <span :class="cn(BADGE_BASE_CLASS, 'shrink-0', taskStatusDict.colorClass(task.status))">
              {{ taskStatusDict.label(task.status) }}
            </span>
          </div>
        </div>
      </div>
    </div>
  </DashboardWidgetCard>
</template>
