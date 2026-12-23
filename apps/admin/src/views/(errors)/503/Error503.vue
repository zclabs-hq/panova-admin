<script setup lang="ts">
import { ErrorState } from '@panova/framework/components/feedback'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { ROUTE_PATH } from '@panova/framework/constants'
import { useAuthStore } from '@panova/framework/stores/auth'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { Button } from '@panova/ui/components/ui/button'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useI18n } from 'vue-i18n'

// 503 服务不可用页：保留登录状态，可以重试或退出登录
defineOptions({ name: 'Error503' })

const { t } = useI18n()

const { router, replaceTo } = useNavigation()

/** 退出时清理当前登录状态 */
const authStore = useAuthStore()

/** 正在退出登录；服务不可用时注销请求要等到超时才返回，期间禁用按钮 */
const { state: isLoggingOut, setTrue: startLoggingOut } = useBoolean()

/** 回到原来要打开的页面，路由守卫会重新加载用户信息；没有记录时从根路径进入 */
function handleRetry() {
  const redirect = router.options.history.state.redirect

  void replaceTo(typeof redirect === 'string'
    ? redirect
    : '/')
}

/** 不再等待服务恢复，退出登录并回到登录页 */
async function handleLogout() {
  startLoggingOut()
  await authStore.logout()
  void replaceTo(ROUTE_PATH.LOGIN)
}
</script>

<template>
  <ErrorState code="503" :title="t('error.serviceUnavailable')" :description="t('error.serviceUnavailableDesc')">
    <template #actions>
      <Button size="sm" :disabled="isLoggingOut" @click="handleRetry">
        {{ t('common.retry') }}
      </Button>
      <LoadingButton variant="outline" size="sm" :loading="isLoggingOut" @click="handleLogout">
        {{ t('nav.logout') }}
      </LoadingButton>
    </template>
  </ErrorState>
</template>
