<script setup lang="ts">
import { LogOut, ShieldCheck, ShieldExclamationPoint } from '@lucide/vue'
import { useImpersonation } from '@panova/framework/composables/business'
import { TOUR_ANCHOR } from '@panova/framework/constants/tour'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { useAuthStore } from '@panova/framework/stores/auth'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { PlainButton } from '@panova/ui/components/ui-ext/plain-button'
import { Popover, PopoverContent, PopoverTrigger } from '@panova/ui/components/ui/popover'
import { getUserDisplayName, toDisplayText } from '@panova/utils/display'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import TenantSwitcher from './TenantSwitcher.vue'

// 顶栏的当前身份：代入时显示代入标识，点开可查看详情并退出；平台显示平台标识；租户交给租户切换器
defineOptions({ name: 'HeaderIdentity' })

const { t } = useI18n()

/** 当前工作区和代入状态 */
const authStore = useAuthStore()

/** 代入会话及退出动作来自同一流程 */
const impersonation = useImpersonation()

/** 顶栏显示当前代入目标和发起人信息 */
const impersonationSession = impersonation.session

/** 顶栏标识上的目标用户称呼，没有登记姓名时用账号 */
const targetName = computed(() => getUserDisplayName(impersonationSession.value && {
  realName: impersonationSession.value.targetRealName,
  account: impersonationSession.value.targetAccount,
}))

/** 有姓名时同时展示姓名和账号，避免同名用户混淆 */
const targetText = computed(() => {
  // 会话结束后记录可能为空
  const value = impersonationSession.value

  if (!value) {
    return ''
  }
  return value.targetRealName
    ? t('shell.impersonation.targetWithAccount', { name: value.targetRealName, account: value.targetAccount })
    : value.targetAccount
})

/** 仅在会话提供到期时间时显示本地时间 */
const expiredAtText = computed(() => {
  const value = impersonationSession.value?.expiredAt

  return value
    ? formatDisplayDateTime(value)
    : ''
})
</script>

<template>
  <Popover v-if="authStore.isImpersonating && impersonationSession">
    <PopoverTrigger as-child>
      <PlainButton
        :data-tour="TOUR_ANCHOR.IDENTITY"
        class="row-inline h-control max-w-56 shrink-0 gap-tight rounded-md bg-warning-subtle px-tight text-xs font-medium text-warning ring-1 ring-warning/30 ring-inset hover:bg-warning/15 dark:hover:bg-warning/20"
      >
        <ShieldExclamationPoint class="size-3.5 shrink-0" aria-hidden="true" />
        <span class="truncate">{{ t('shell.impersonation.badge', { name: targetName }) }}</span>
      </PlainButton>
    </PopoverTrigger>
    <PopoverContent align="end" class="col w-72 gap-base text-xs">
      <p class="row-inline gap-tight text-sm font-medium text-warning">
        <ShieldExclamationPoint class="size-4 shrink-0" aria-hidden="true" />
        {{ t('shell.impersonation.title') }}
      </p>
      <dl class="grid grid-cols-[auto_1fr] gap-x-base gap-y-tight">
        <dt class="text-muted-foreground">
          {{ t('shell.impersonation.target') }}
        </dt>
        <dd class="min-w-0 wrap-anywhere">
          {{ targetText }}
        </dd>
        <dt class="text-muted-foreground">
          {{ t('shell.impersonation.tenant') }}
        </dt>
        <dd class="min-w-0 wrap-anywhere">
          {{ impersonationSession.targetTenantName }}
        </dd>
        <dt class="text-muted-foreground">
          {{ t('shell.impersonation.actor') }}
        </dt>
        <dd class="min-w-0 wrap-anywhere">
          {{ toDisplayText(impersonationSession.actorRealName) }}
        </dd>
        <template v-if="expiredAtText">
          <dt class="text-muted-foreground">
            {{ t('shell.impersonation.expiredAt') }}
          </dt>
          <dd>
            {{ expiredAtText }}
          </dd>
        </template>
      </dl>
      <LoadingButton
        variant="outline"
        size="sm"
        class="w-full border-warning/40 text-warning hover:bg-warning/10 hover:text-warning dark:border-warning/40 dark:hover:bg-warning/15 dark:hover:text-warning [&>svg]:size-3.5"
        :loading="impersonation.ending.value"
        @click="impersonation.end()"
      >
        <template #icon>
          <LogOut aria-hidden="true" />
        </template>
        {{ t('shell.impersonation.exit') }}
      </LoadingButton>
    </PopoverContent>
  </Popover>
  <!-- 平台标识：移动端只留盾牌图标给面包屑让出宽度，文字保留给读屏 -->
  <span
    v-else-if="authStore.isPlatformWorkspace"
    :data-tour="TOUR_ANCHOR.IDENTITY"
    class="row-inline h-control shrink-0 gap-tight rounded-md bg-primary/10 px-tight text-xs font-medium text-primary"
    :title="t('nav.namespace.platform')"
  >
    <ShieldCheck class="size-3.5 shrink-0" aria-hidden="true" />
    <span class="max-md:sr-only">{{ t('nav.namespace.platform') }}</span>
  </span>
  <TenantSwitcher v-else />
</template>
