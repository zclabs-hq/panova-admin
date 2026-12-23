<script setup lang="ts">
import type { UseUserLoginLockReturn } from '../composables/useUserLoginLock'
import { LoadingState } from '@panova/framework/components/feedback'
import { FormSheet } from '@panova/framework/components/form'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE } from '@panova/framework/enums'
import { formatDurationFromMinutes } from '@panova/framework/lib/dayjs'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { getUserDisplayName } from '@panova/utils/display'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 查看用户各登录方式的失败次数与锁定状态，并解除锁定
defineOptions({ name: 'UserLoginLockSheet' })

const props = defineProps<Props>()

interface Props {
  /** 当前用户的登录锁定状态及解锁流程 */
  loginLock: UseUserLoginLockReturn
}

const { t } = useI18n()

/** 身份类型字典 */
const identityTypeDict = useDict(DICT_TYPE.IDENTITY_TYPE)

/** 标题包含当前用户名称 */
const title = computed(() =>
  t('page.system.user.loginLock.title', {
    name: getUserDisplayName(props.loginLock.row.value),
  }),
)

/** 关闭抽屉时同步清理当前目标 */
const sheetOpen = computed({
  get: () => props.loginLock.open.value,
  set: (value) => {
    if (!value) {
      props.loginLock.handleCloseSheet()
    }
  },
})

/**
 * 剩余锁定时长按分钟向上取整，与登录页的锁定提示一致
 *
 * @param seconds 剩余锁定秒数
 * @returns 形如「15 分」「1 时 30 分」的时长文案
 */
function formatRemaining(seconds: number) {
  return formatDurationFromMinutes(Math.ceil(seconds / 60))
}
</script>

<template>
  <FormSheet
    v-model:open="sheetOpen"
    :title="title"
    :description="t('page.system.user.loginLock.hint')"
    width="sm"
    :ok-text="t('page.system.user.loginLock.unlock')"
    :ok-disabled="props.loginLock.loading.value || !props.loginLock.unlockable.value"
    :loading="props.loginLock.submitting.value"
    :cancel-text="t('common.close')"
    @submit="props.loginLock.handleUnlock"
  >
    <div class="col h-full min-h-0 gap-base">
      <LoadingState v-if="props.loginLock.loading.value" :rows="3" />
      <ul v-else class="col gap-tight">
        <li
          v-for="lock in props.loginLock.locks.value"
          :key="lock.identityType"
          class="col gap-1 rounded-md bg-muted/40 p-tight"
        >
          <div class="row-between min-w-0 gap-base">
            <span class="min-w-0 truncate text-sm font-medium">{{ identityTypeDict.label(lock.identityType) }}</span>
            <span
              v-if="lock.lockRemainingSeconds > 0"
              class="shrink-0" :class="[BADGE_BASE_CLASS, TONE_CLASS.warning]"
            >
              {{ t('page.system.user.loginLock.locked', { time: formatRemaining(lock.lockRemainingSeconds) }) }}
            </span>
          </div>
          <p class="text-caption-muted">
            {{ t('page.system.user.loginLock.failureCount', { n: lock.failureCount }) }}
          </p>
        </li>
      </ul>
    </div>
  </FormSheet>
</template>
