<script setup lang="ts">
import { CircleExclamationPoint, Clock } from '@lucide/vue'
import { useAuthStore } from '@panova/framework/stores/auth'
import { cn } from '@panova/ui/lib/cn'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 租户工作区的订阅提醒：临期用警告色，宽限期和已到期用危险色，状态由登录上下文给出
defineOptions({ name: 'TenantSubscriptionBanner' })

const { t } = useI18n()

/** 当前工作区和登录状态 */
const auth = useAuthStore()

/** 需要展示的提醒，没有时为空 */
const notice = computed(() => {
  const status = auth.workspace?.tenant?.subscriptionStatus

  if (!status || !auth.isLoggedIn || !auth.isTenantWorkspace)
    return null
  if (status.expired) {
    return {
      urgent: true,
      text: t('tenantQuota.expired'),
    }
  }
  if (status.grace) {
    return {
      urgent: true,
      text: t('tenantQuota.grace', { date: status.graceUntil }),
    }
  }
  return status.expiring
    ? {
        urgent: false,
        text: t('tenantQuota.expiring', { date: status.expiredDate }),
      }
    : null
})
</script>

<template>
  <div
    v-if="notice"
    role="status"
    :class="cn(
      'mx-tight mt-tight row min-h-control gap-tight rounded-md border px-tight py-0.5 text-xs',
      notice.urgent ? 'border-destructive/20 bg-destructive-subtle text-destructive' : 'border-warning/20 bg-warning-subtle text-warning',
    )"
  >
    <component :is="notice.urgent ? CircleExclamationPoint : Clock" class="size-3.5 shrink-0" aria-hidden="true" />
    <span class="min-w-0 truncate">{{ notice.text }}</span>
  </div>
</template>
