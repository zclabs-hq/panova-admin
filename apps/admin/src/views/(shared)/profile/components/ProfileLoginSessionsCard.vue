<script setup lang="ts">
import type { LoginSessionResult } from '@panova/framework/service/api'
import type { Component } from 'vue'
import type { UseProfileLoginSessionsReturn } from '../composables/useProfileLoginSessions'
import { ChevronDown, Laptop, LogOut, Monitor, RefreshCw, ScanLine, Smartphone } from '@lucide/vue'
import { ConfirmDialog } from '@panova/framework/components/form'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, isLoginSessionActive } from '@panova/framework/enums'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { Button } from '@panova/ui/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@panova/ui/components/ui/collapsible'
import { Skeleton } from '@panova/ui/components/ui/skeleton'
import { toDisplayText } from '@panova/utils/display'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  formatProfileSessionMeta,
  formatProfileSessionRegion,
  formatProfileSessionTitle,
  formatProfileSessionWorkspace,
  getProfileSessionIconKind,
  orderProfileSessions,
  PROFILE_SESSION_SKELETON_COUNT,
} from '../shared'
import ProfileSectionCard from './ProfileSectionCard.vue'

// 个人中心登录设备列表、设备详情展示与下线操作
defineOptions({ name: 'ProfileLoginSessionsCard' })

const props = defineProps<Props>()

interface Props {
  /** 当前用户的登录会话状态 */
  ctx: UseProfileLoginSessionsReturn
}

const { t } = useI18n()

/** 登录设备字典 */
const deviceDict = useDict(DICT_TYPE.LOGIN_DEVICE)

/** 会话工作区类型字典 */
const contextTypeDict = useDict(DICT_TYPE.WORKSPACE_TYPE)

/** 查询返回的全部登录会话数量 */
const totalSessionCount = computed(() => props.ctx.sessions.value.length)

/** 当前设备优先，其余按最近活跃时间倒序展示全部会话 */
const orderedSessions = computed(() => {
  return orderProfileSessions(props.ctx.sessions.value, session => props.ctx.isCurrent(session))
})

/**
 * 生成登录设备列表中的会话标题
 * @param session 当前登录设备会话
 */
function getSessionTitle(session: LoginSessionResult): string {
  return formatProfileSessionTitle(session, deviceDict.label)
}

/**
 * 生成登录设备列表中的会话补充信息
 * @param session 当前登录设备会话
 */
function getSessionMeta(session: LoginSessionResult): string {
  return formatProfileSessionMeta(session, t)
}

/**
 * 根据设备类型选择登录设备列表使用的图标组件
 * @param session 当前登录设备会话
 */
function getSessionIcon(session: LoginSessionResult): Component {
  const kind = getProfileSessionIconKind(session)

  if (kind === 'mobile')
    return Smartphone
  if (kind === 'pda')
    return ScanLine
  if (kind === 'laptop')
    return Laptop
  return Monitor
}
</script>

<template>
  <ProfileSectionCard
    :title="t('page.profile.loginDevicesTitle')"
    :description="t('page.profile.loginDevicesDesc', { count: totalSessionCount })"
  >
    <template #actions>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        class="danger-action-state"
        :disabled="props.ctx.loading.value || !props.ctx.canRevokeOthers.value || props.ctx.revokeSubmitting.value"
        @click="props.ctx.revokeOthers.handleOpenDialog(props.ctx.otherActiveCount.value)"
      >
        <LogOut class="size-3.5" aria-hidden="true" />
        {{ t('page.profile.exitOtherDevices') }}
      </Button>
      <LoadingButton
        variant="ghost"
        size="sm"
        :loading="props.ctx.refreshing.value"
        @click="props.ctx.refresh"
      >
        <template #icon>
          <RefreshCw />
        </template>
        {{ t('common.refresh') }}
      </LoadingButton>
    </template>

    <div v-if="props.ctx.loading.value" class="col gap-tight py-tight">
      <Skeleton v-for="index in PROFILE_SESSION_SKELETON_COUNT" :key="index" class="h-control-spacious" />
    </div>

    <!-- 设备逐行排列，行间浅分割线；支持展开查看设备详情并下线其他设备 -->
    <div v-else-if="orderedSessions.length > 0" class="divided-list">
      <Collapsible
        v-for="session in orderedSessions"
        :key="session.id"
        class="py-tight"
      >
        <div class="row flex-wrap gap-x-base gap-y-tight">
          <div class="flex min-w-0 flex-1 items-start gap-tight">
            <component :is="getSessionIcon(session)" class="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <div class="col min-w-0 flex-1 gap-0.5">
              <p class="row min-w-0 flex-wrap gap-tight">
                <span class="truncate text-sm text-foreground" :title="getSessionTitle(session)">
                  {{ getSessionTitle(session) }}
                </span>
                <span
                  v-if="props.ctx.isCurrent(session)"
                  class="row-inline shrink-0 rounded-full bg-selection px-tight text-xs text-selection-foreground"
                >
                  {{ t('page.profile.currentDevice') }}
                </span>
              </p>
              <p class="truncate text-caption-muted" :title="getSessionMeta(session)">
                {{ getSessionMeta(session) }}
              </p>
            </div>
          </div>

          <div class="row shrink-0 gap-1">
            <CollapsibleTrigger as-child>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                class="group text-muted-foreground"
              >
                {{ t('page.profile.deviceDetail') }}
                <ChevronDown
                  class="size-3.5 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none"
                  aria-hidden="true"
                />
              </Button>
            </CollapsibleTrigger>

            <Button
              v-if="!props.ctx.isCurrent(session) && props.ctx.canRevoke(session)"
              type="button"
              class="shrink-0 danger-action-state"
              variant="ghost"
              size="sm"
              :disabled="props.ctx.revokeSubmitting.value"
              @click="props.ctx.revoke.handleOpenDialog(session)"
            >
              <LogOut class="size-3.5" aria-hidden="true" />
              {{ t('page.profile.exitDevice') }}
            </Button>
            <span
              v-else-if="!props.ctx.isCurrent(session) && !isLoginSessionActive(session.status)"
              class="shrink-0 text-caption-muted"
            >
              {{ t('page.profile.sessionOfflineBadge') }}
            </span>
          </div>
        </div>

        <CollapsibleContent>
          <div class="mt-tight rounded-md surface-muted p-tight">
            <dl class="grid gap-x-base gap-y-tight text-sm sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <dt class="text-caption-muted">
                  {{ t('page.profile.sessionDetail.loginDevice') }}
                </dt>
                <dd>{{ deviceDict.label(session.loginDevice) }}</dd>
              </div>
              <div>
                <dt class="text-caption-muted">
                  {{ t('page.profile.sessionDetail.workspace') }}
                </dt>
                <dd class="wrap-break-word">
                  {{ formatProfileSessionWorkspace(session, contextTypeDict.label) }}
                </dd>
              </div>
              <div>
                <dt class="text-caption-muted">
                  {{ t('page.profile.sessionDetail.clientIp') }}
                </dt>
                <dd class="wrap-break-word">
                  {{ toDisplayText(session.clientIp) }}
                </dd>
              </div>
              <div>
                <dt class="text-caption-muted">
                  {{ t('page.profile.sessionDetail.clientRegion') }}
                </dt>
                <dd class="wrap-break-word">
                  {{ toDisplayText(formatProfileSessionRegion(session.clientRegion)) }}
                </dd>
              </div>
              <div>
                <dt class="text-caption-muted">
                  {{ t('page.profile.sessionDetail.loginTime') }}
                </dt>
                <dd>{{ formatDisplayDateTime(session.createdAt) }}</dd>
              </div>
              <div>
                <dt class="text-caption-muted">
                  {{ t('page.profile.sessionDetail.lastActiveAt') }}
                </dt>
                <dd>{{ formatDisplayDateTime(session.lastActiveAt) }}</dd>
              </div>
              <div>
                <dt class="text-caption-muted">
                  {{ t('page.profile.sessionDetail.expiredAt') }}
                </dt>
                <dd>{{ formatDisplayDateTime(session.expiredAt) }}</dd>
              </div>
              <div class="sm:col-span-2 lg:col-span-3">
                <dt class="text-caption-muted">
                  {{ t('page.profile.sessionDetail.userAgent') }}
                </dt>
                <dd class="font-mono text-caption-muted break-all">
                  {{ toDisplayText(session.userAgent) }}
                </dd>
              </div>
            </dl>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>

    <div v-else class="col items-center gap-tight state-empty-muted">
      <Monitor class="size-5 opacity-60" />
      <p>{{ t('page.profile.noLoginDevices') }}</p>
    </div>

    <ConfirmDialog
      :ctx="props.ctx.revoke.dialog"
      :title="t('page.profile.exitDevice')"
      :ok-text="t('page.profile.exitDevice')"
    />
    <ConfirmDialog
      :ctx="props.ctx.revokeOthers.dialog"
      :title="t('page.profile.exitOtherDevices')"
      :ok-text="t('page.profile.exitOtherDevices')"
    />
  </ProfileSectionCard>
</template>
