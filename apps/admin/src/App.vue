<script setup lang="ts">
import { Favicon } from '@panova/framework/components/logo'
import { CommandMenu, IdentitySwitchOverlay, PasswordExpiryGuard, useAppUpdateNotice } from '@panova/framework/components/shell'
import { useImpersonation } from '@panova/framework/composables/business'
import { useHotkeys } from '@panova/framework/composables/useHotkeys'
import { useTheme } from '@panova/framework/composables/useTheme'
import { useWatermark } from '@panova/framework/composables/useWatermark'
import { useRoute } from '@panova/framework/router'
import { useAuthStore } from '@panova/framework/stores/auth'
import { useSystemSettingStore } from '@panova/framework/stores/system-setting'
import { Toaster } from '@panova/ui/components/ui/sonner'
import { TooltipProvider } from '@panova/ui/components/ui/tooltip'
import { TOASTER_PROPS } from '@panova/ui/lib/toast'
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'

// 应用根组件
defineOptions({ name: 'App' })

const { t, locale } = useI18n()

/** 应用壳主题状态，用于同步全局通知样式 */
const { isDark } = useTheme()

/** 登录上下文变化时需要刷新运行时系统设置 */
const authStore = useAuthStore()

/** 运行时系统配置，用于全局水印等能力 */
const systemSettingStore = useSystemSettingStore()

const route = useRoute()

/** 登录初始化后尝试恢复租户模拟上下文 */
const impersonation = useImpersonation()

useAppUpdateNotice()
useHotkeys()
useWatermark()

/** 与当前明暗主题同步的通知组件主题 */
const toasterTheme = computed<'light' | 'dark'>(() => isDark.value ? 'dark' : 'light')

// 每次应用加载只执行一次模拟上下文恢复检查
let initialRecoverChecked = false

// 登录上下文清除时重置运行时系统设置
// 建立上下文时设置已由 `initAuth` 从 `me/context` 写入，不再重复请求
watch(
  () => authStore.isInitialized,
  (initialized) => {
    if (!initialized) {
      systemSettingStore.reset()
      return
    }

    if (!initialRecoverChecked) {
      initialRecoverChecked = true
      void impersonation.recover()
    }
  },
  { immediate: true },
)

// 路由、系统标题或界面语言变化时立即同步浏览器页签标题
watch(
  [
    () => route.meta.title,
    () => systemSettingStore.systemAppearance.systemTitle,
    locale,
  ],
  ([pageTitle, systemTitle]) => {
    document.title = typeof pageTitle === 'string'
      ? `${t(pageTitle)} | ${systemTitle}`
      : systemTitle
  },
  { immediate: true },
)
</script>

<template>
  <TooltipProvider :delay-duration="200" ignore-non-keyboard-focus>
    <Favicon />
    <RouterView />
    <CommandMenu />
    <PasswordExpiryGuard v-if="authStore.isLoggedIn" />
    <IdentitySwitchOverlay />
    <Toaster v-bind="TOASTER_PROPS" :theme="toasterTheme" />
  </TooltipProvider>
</template>
