<script setup lang="ts">
import type { TenantAggregateAdminResult, TenantResult } from '@panova/framework/service/api'
import type { Component } from 'vue'
import { BuildingComplex, LogIn, PencilLine, RotateCcwClock } from '@lucide/vue'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { Avatar, AvatarFallback } from '@panova/ui/components/ui/avatar'
import { Button } from '@panova/ui/components/ui/button'
import { Separator } from '@panova/ui/components/ui/separator'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { EMPTY_VALUE_PLACEHOLDER, getAvatarInitial, getUserDisplayName } from '@panova/utils/display'
import { isPresent } from '@panova/utils/value'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { getTenantRoleLabelKey } from '../shared'

interface TenantActivityEntry {
  id: string
  icon: Component
  labelKey: string
  operator: string
  time: string
}

// 租户业主卡：显示租户管理员、上次登录和最近操作记录，可直接代入业主账号
defineOptions({ name: 'TenantAdminCard' })

const props = defineProps<{
  /** 后端返回的租户管理员摘要，尚未加载时可为空 */
  admin: Nullish<TenantAggregateAdminResult>
  /** 当前租户及其活动记录 */
  tenant: TenantResult
  /** 当前身份是否允许代入业主 */
  canImpersonate: boolean
  /** 是否允许查看当前租户的代入记录 */
  canViewImpersonation: boolean
}>()

const emit = defineEmits<{
  /** 打开当前租户的代入记录 */
  viewImpersonation: []
  /** 请求代入当前租户管理员 */
  impersonate: []
}>()

const { t } = useI18n()

/** 优先展示管理员真实姓名，没有姓名时回退到账号，避免负责人卡片出现空白 */
const adminName = computed(() => {
  const realName = props.admin?.realName.trim()

  if (realName != null && realName.length > 0)
    return realName

  const account = props.admin?.account.trim()

  if (account != null && account.length > 0)
    return account

  return t('page.system.tenant.adminUnavailable')
})

/** 根据管理员角色编码解析本地化名称，编码未知时保留后端原值便于识别 */
const roleLabel = computed(() => {
  if (!props.admin)
    return ''

  const labelKey = getTenantRoleLabelKey(props.admin.roleCode)

  return labelKey
    ? t(labelKey)
    : props.admin.roleCode
})

/** 格式化管理员最后登录时间；管理员不存在或时间缺失时显示统一占位符 */
const loginTime = computed(() => formatDisplayDateTime(props.admin?.lastLoginTime))

/** 只有后端返回创建或修改记录时才显示；缺失字段不在前端推断 */
const activities = computed<TenantActivityEntry[]>(() => {
  const entries: TenantActivityEntry[] = []

  if (props.tenant.updatedAt) {
    entries.push({
      id: `updated-${props.tenant.updatedAt}`,
      icon: PencilLine,
      labelKey: 'page.system.tenant.activity.updated',
      operator: [props.tenant.updatedByName, props.tenant.updatedBy].find(isPresent) ?? EMPTY_VALUE_PLACEHOLDER,
      time: props.tenant.updatedAt,
    })
  }

  if (props.tenant.createdAt) {
    entries.push({
      id: `created-${props.tenant.createdAt}`,
      icon: BuildingComplex,
      labelKey: 'page.system.tenant.activity.created',
      operator: [props.tenant.createdByName, props.tenant.createdBy].find(isPresent) ?? EMPTY_VALUE_PLACEHOLDER,
      time: props.tenant.createdAt,
    })
  }

  return entries.slice(0, 3)
})
</script>

<template>
  <!-- 租户业主卡：显示头像、登录信息和最近操作记录 -->
  <aside class="col min-w-0 gap-base rounded-md surface-raised p-base">
    <div class="row-between gap-tight">
      <h3 class="text-title">
        {{ t('page.system.tenant.ownerTitle') }}
      </h3>
      <!-- 具备代入权限时可从业主卡直接代入业主账号，替客户排查问题 -->
      <Button
        v-if="props.canImpersonate && props.admin"
        type="button"
        variant="outline"
        size="sm"
        @click="emit('impersonate')"
      >
        <LogIn class="size-4" aria-hidden="true" />
        {{ t('page.system.tenant.impersonate') }}
      </Button>
    </div>

    <!-- 业主信息：显示管理员头像和最后登录时间 -->
    <template v-if="props.admin">
      <div class="row gap-base">
        <Avatar class="size-11 shrink-0">
          <AvatarFallback class="bg-primary/10 font-semibold text-primary">
            {{ getAvatarInitial(getUserDisplayName(props.admin)) }}
          </AvatarFallback>
        </Avatar>

        <div class="col min-w-0 flex-1 gap-0.5">
          <div class="row min-w-0 flex-wrap gap-tight">
            <p class="truncate text-sm font-medium">
              {{ adminName }}
            </p>
            <span class="shrink-0" :class="[BADGE_BASE_CLASS, TONE_CLASS.primary]">
              {{ roleLabel }}
            </span>
          </div>
          <p class="truncate font-mono text-caption-muted">
            {{ props.admin.account }}
          </p>
        </div>
      </div>

      <!-- 成员数由概览页顶部的指标条显示，这里仅保留业主登录信息 -->
      <div class="row-between min-w-0 flex-wrap gap-x-tight gap-y-0.5 rounded-md bg-muted/40 px-base py-tight">
        <p class="row-inline gap-1 text-caption-muted">
          <RotateCcwClock class="size-3.5" aria-hidden="true" />
          {{ t('page.system.tenant.lastLoginTime') }}
        </p>
        <p class="max-w-full truncate text-sm font-medium" :title="loginTime">
          {{ loginTime }}
        </p>
      </div>
    </template>

    <div v-else class="row-center min-h-24 state-dashed-muted">
      {{ t('page.system.tenant.adminUnavailable') }}
    </div>

    <Separator />

    <!-- 最近操作记录：后端给了才显示，最多三条 -->
    <section class="col min-h-0 gap-base">
      <div class="row-between gap-tight">
        <h3 class="text-title-compact">
          {{ t('page.system.tenant.activity.title') }}
        </h3>
        <Button
          v-if="props.canViewImpersonation"
          type="button"
          variant="link"
          size="sm"
          class="h-auto p-0 align-baseline text-xs font-normal"
          @click="emit('viewImpersonation')"
        >
          {{ t('page.system.tenant.viewAllImpersonation') }}
        </Button>
      </div>

      <div v-if="activities.length > 0" class="col gap-1">
        <div
          v-for="activity in activities"
          :key="activity.id"
          class="grid grid-cols-[auto_minmax(0,1fr)] gap-tight rounded-md p-tight hover:bg-accent"
        >
          <component :is="activity.icon" class="mt-0.5 size-4 text-muted-foreground" aria-hidden="true" />
          <div class="col min-w-0 gap-0.5">
            <p class="truncate text-sm font-medium">
              {{ t(activity.labelKey) }}
            </p>
            <div class="row-between gap-tight text-caption-muted">
              <span class="truncate">{{ activity.operator }}</span>
              <time class="shrink-0">{{ formatDisplayDateTime(activity.time) }}</time>
            </div>
          </div>
        </div>
      </div>

      <div v-else class="row-center min-h-24 state-dashed-muted">
        {{ t('page.system.tenant.activity.empty') }}
      </div>
    </section>
  </aside>
</template>
