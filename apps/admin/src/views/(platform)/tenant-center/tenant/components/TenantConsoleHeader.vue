<script setup lang="ts">
import type { TenantAggregateAdminResult, TenantResult } from '@panova/framework/service/api'
import { Archive, CircleExclamationPoint, Ellipsis, Power, SquarePen, Trash } from '@lucide/vue'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, TENANT_STATUS } from '@panova/framework/enums'
import { formatDate } from '@panova/framework/lib/dayjs'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { Avatar, AvatarFallback } from '@panova/ui/components/ui/avatar'
import { Button } from '@panova/ui/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@panova/ui/components/ui/dropdown-menu'
import { Skeleton } from '@panova/ui/components/ui/skeleton'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { EMPTY_VALUE_PLACEHOLDER, getAvatarInitial } from '@panova/utils/display'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  getTenantExpiryHint,
  isTenantArchived,
} from '../shared'

// 租户详情头：名称、编码和基本信息条，停用、归档或临近到期时给出提示，带编辑、启停、归档、删除操作
defineOptions({ name: 'TenantConsoleHeader' })

const props = defineProps<{
  /** 当前租户，数据尚未就绪时为空 */
  tenant: Nullable<TenantResult>
  /** 租户管理员摘要，聚合详情未返回时为空 */
  admin: Nullish<TenantAggregateAdminResult>
  /** 租户文件存储名称，为空表示使用平台默认存储 */
  storageName: Nullable<string>
  /** 租户详情是否正在加载 */
  loading: boolean
  /** 当前身份可否编辑租户 */
  canUpdate: boolean
  /** 当前身份可否切换租户状态 */
  canStatus: boolean
  /** 当前身份可否归档或删除租户 */
  canDelete: boolean
}>()

const emit = defineEmits<{
  /** 请求编辑当前租户 */
  edit: [value: TenantResult]
  /** 请求启用或停用当前租户 */
  toggleStatus: [value: TenantResult]
  /** 请求归档当前租户 */
  archive: [value: TenantResult]
  /** 请求删除当前租户 */
  delete: [value: TenantResult]
}>()

const { t } = useI18n()

/** 租户状态字典 */
const statusDict = useDict(DICT_TYPE.TENANT_STATUS)

/** 当前租户是否已经归档 */
const archived = computed(() => isTenantArchived(props.tenant))

/** 套餐名称作为背景文字 */
const planWord = computed(() => props.tenant?.planName.toUpperCase() ?? '')

/** 负责人优先显示姓名，没有姓名时回退账号 */
const ownerName = computed(() => {
  const realName = props.admin?.realName.trim()

  return realName && realName.length > 0
    ? realName
    : (props.admin?.account ?? EMPTY_VALUE_PLACEHOLDER)
})

/** 当前租户的到期提示 */
const expiryHint = computed(() => getTenantExpiryHint(props.tenant?.expiredDate))

/** 租户状态横幅提示：停用和归档优先于到期提示 */
const notice = computed(() => {
  const tenant = props.tenant

  if (!tenant)
    return null

  if (archived.value) {
    return {
      text: t('page.system.tenant.archivedReadonly'),
      destructive: false,
    }
  }

  if (tenant.status === TENANT_STATUS.DISABLED) {
    return {
      text: t('page.system.tenant.disabledNotice'),
      destructive: false,
    }
  }

  const hint = expiryHint.value

  if (!hint)
    return null

  if (hint.expired) {
    return {
      text: t('page.system.tenant.expiredNotice'),
      destructive: true,
    }
  }

  return {
    text: t('page.system.tenant.expiringNotice', {
      when: t(hint.labelKey, { days: hint.days }),
    }),
    destructive: false,
  }
})

/** 通知父组件打开当前租户的编辑弹层 */
function handleEdit() {
  if (props.tenant)
    emit('edit', props.tenant)
}

/** 通知父组件切换当前租户的启用状态 */
function handleToggleStatus() {
  if (props.tenant)
    emit('toggleStatus', props.tenant)
}

/** 通知父组件归档当前租户 */
function handleArchive() {
  if (props.tenant)
    emit('archive', props.tenant)
}

/** 通知父组件删除当前租户 */
function handleDelete() {
  if (props.tenant)
    emit('delete', props.tenant)
}
</script>

<template>
  <div class="col">
    <header class="tenant-console-cover relative isolate row-between min-h-18 gap-base overflow-hidden bg-card p-base">
      <span
        v-if="planWord"
        aria-hidden="true"
        class="tenant-console-plan pointer-events-none absolute -z-1 hidden max-w-2/5 truncate text-5xl leading-none font-semibold text-primary/12 select-none sm:block"
      >{{ planWord }}</span>

      <!-- 加载中显示骨架占位 -->
      <template v-if="props.loading && !props.tenant">
        <div class="row min-w-0 flex-1 gap-base">
          <Skeleton class="size-12 rounded-full" />
          <div class="col min-w-0 flex-1 gap-tight">
            <Skeleton class="h-5 w-48" />
            <Skeleton class="h-4 w-80" />
          </div>
        </div>
        <Skeleton class="h-control w-28" />
      </template>

      <!-- 加载好后：左边租户信息，右边操作按钮 -->
      <template v-else-if="props.tenant">
        <!-- 左侧：头像、名称、状态、全称和编码 -->
        <div class="row min-w-0 flex-1 gap-base">
          <Avatar class="size-12 shrink-0">
            <AvatarFallback class="bg-primary/10 text-base font-semibold text-primary">
              {{ getAvatarInitial(props.tenant.name) }}
            </AvatarFallback>
          </Avatar>

          <div class="col min-w-0 gap-1">
            <div class="row min-w-0 gap-base">
              <h1 class="truncate text-xl font-semibold">
                {{ props.tenant.name }}
              </h1>
              <span
                class="shrink-0"
                :class="[BADGE_BASE_CLASS, statusDict.colorClass(props.tenant.status)]"
              >
                {{ statusDict.label(props.tenant.status) }}
              </span>
            </div>
            <div class="row min-w-0 flex-wrap gap-x-base gap-y-1 text-caption-muted">
              <span v-if="props.tenant.fullName" class="max-w-full truncate text-description-muted">
                {{ props.tenant.fullName }}
              </span>
              <span class="font-mono" :class="[BADGE_BASE_CLASS, TONE_CLASS.muted]">
                {{ props.tenant.code }}
              </span>
            </div>
          </div>
        </div>

        <!-- 右侧：编辑按钮和更多菜单，菜单含启停、归档和删除 -->
        <div class="row shrink-0 justify-end gap-tight">
          <Button
            v-if="props.canUpdate"
            type="button"
            variant="outline"
            size="sm"
            @click="handleEdit"
          >
            <SquarePen class="size-4" aria-hidden="true" />
            {{ t('common.edit') }}
          </Button>

          <DropdownMenu v-if="(props.canStatus && !archived) || props.canDelete">
            <DropdownMenuTrigger as-child>
              <ActionIconButton
                variant="outline"
                :tight="false"
                :label="t('common.more')"
              >
                <Ellipsis aria-hidden="true" />
              </ActionIconButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" class="w-40">
              <DropdownMenuItem
                v-if="props.canStatus && !archived"
                class="cursor-pointer"
                @click="handleToggleStatus"
              >
                <Power aria-hidden="true" />
                {{ props.tenant.status === TENANT_STATUS.ACTIVE ? t('common.disabled') : t('common.enabled') }}
              </DropdownMenuItem>
              <DropdownMenuItem
                v-if="props.canStatus && !archived"
                class="cursor-pointer"
                @click="handleArchive"
              >
                <Archive aria-hidden="true" />
                {{ t('page.system.tenant.status.archived') }}
              </DropdownMenuItem>
              <DropdownMenuSeparator v-if="props.canStatus && !archived && props.canDelete" />
              <DropdownMenuItem
                v-if="props.canDelete"
                class="cursor-pointer"
                variant="destructive"
                @click="handleDelete"
              >
                <Trash aria-hidden="true" />
                {{ t('common.delete') }}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </template>
    </header>

    <!-- 基本信息条：套餐、到期、负责人、文件存储和创建时间 -->
    <dl
      v-if="props.tenant"
      class="grid grid-cols-2 gap-base border-t bg-muted/20 px-base py-tight sm:grid-cols-3 xl:grid-cols-5"
    >
      <div class="col min-w-0 gap-0.5">
        <dt class="text-caption-muted">
          {{ t('page.system.tenant.planLabel') }}
        </dt>
        <dd class="truncate text-sm font-medium">
          {{ props.tenant.planName }}
        </dd>
      </div>
      <div class="col min-w-0 gap-0.5">
        <dt class="text-caption-muted">
          {{ t('page.system.tenant.expiredAt') }}
        </dt>
        <dd class="row min-w-0 gap-tight">
          <span class="text-sm font-medium">
            {{ props.tenant.expiredDate ? formatDate(props.tenant.expiredDate) : t('page.system.tenant.longTerm') }}
          </span>
          <span
            v-if="expiryHint"
            class="truncate text-xs"
            :class="expiryHint.expired ? 'text-destructive' : 'text-warning'"
          >
            {{ t(expiryHint.labelKey, { days: expiryHint.days }) }}
          </span>
        </dd>
      </div>
      <div class="col min-w-0 gap-0.5">
        <dt class="text-caption-muted">
          {{ t('page.system.tenant.ownerUser') }}
        </dt>
        <dd class="truncate text-sm font-medium">
          {{ ownerName }}
        </dd>
      </div>
      <div class="col min-w-0 gap-0.5">
        <dt class="text-caption-muted">
          {{ t('page.system.tenant.fileStorage') }}
        </dt>
        <dd class="truncate text-sm font-medium">
          {{ props.storageName ?? t('page.system.tenant.defaultStorage') }}
        </dd>
      </div>
      <div class="col min-w-0 gap-0.5">
        <dt class="text-caption-muted">
          {{ t('common.createdAt') }}
        </dt>
        <dd class="text-sm font-medium">
          {{ formatDate(props.tenant.createdAt) }}
        </dd>
      </div>
    </dl>

    <!-- 停用、归档或临近到期时提示成员受到的影响 -->
    <p
      v-if="notice"
      class="row gap-tight border-t px-base py-tight text-sm"
      :class="notice.destructive ? TONE_CLASS.destructive : TONE_CLASS.warning"
    >
      <CircleExclamationPoint class="size-4 shrink-0" aria-hidden="true" />
      {{ notice.text }}
    </p>
  </div>
</template>

<style scoped>
/* 两片错位的浅色面集中在右侧，左侧留给租户名称 */
.tenant-console-cover::before,
.tenant-console-cover::after {
  content: '';
  position: absolute;
  z-index: -2;
  top: 50%;
  width: 42%;
  height: 280%;
  border: 1px solid color-mix(in oklab, var(--primary) 10%, transparent);
  border-radius: var(--radius-xl);
  transform: translateY(-50%) rotate(-30deg);
  pointer-events: none;
}

.tenant-console-cover::before {
  right: -11%;
  background-color: color-mix(in oklab, var(--primary) 7%, var(--card));
}

.tenant-console-cover::after {
  right: 8%;
  background-color: color-mix(in oklab, var(--primary) 3%, var(--card));
}

/* 套餐文字位于背景色面之上，留出名称和操作按钮的位置 */
.tenant-console-plan {
  top: 50%;
  right: 16%;
  transform: translateY(-50%);
}
</style>
