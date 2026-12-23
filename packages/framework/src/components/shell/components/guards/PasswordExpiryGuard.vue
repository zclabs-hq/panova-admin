<script setup lang="ts">
import { usePasswordExpiryReminder } from '@panova/framework/composables/business'
import { useAuthStore } from '@panova/framework/stores/auth'
import { defineAsyncComponent } from 'vue'

// 密码过期时强制改密，临期提醒可在本次会话内关闭
defineOptions({ name: 'PasswordExpiryGuard' })

/** 强制改密弹层只在密码已过期时下载，改密表单和表单组件不进首屏 */
const PasswordExpiryDialog = defineAsyncComponent(() => import('./PasswordExpiryDialog.vue'))

/** 当前用户和密码安全状态 */
const authStore = useAuthStore()

usePasswordExpiryReminder()
</script>

<template>
  <PasswordExpiryDialog v-if="authStore.mustChangePassword" />
</template>
