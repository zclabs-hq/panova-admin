<script setup lang="ts">
import { Check, Languages, LogOut, PanelsTopLeft, RefreshCw, Settings, UserCog } from '@lucide/vue'
import { EDIT_DASHBOARD_LAYOUT } from '@panova/framework/components/dashboard'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { useThemeMode } from '@panova/framework/composables/useTheme'
import { ROUTE_PATH } from '@panova/framework/constants'
import { TOUR_ANCHOR } from '@panova/framework/constants/tour'
import { LOCALE_OPTIONS } from '@panova/framework/locales'
import { useAppStore } from '@panova/framework/stores/app'
import { useAuthStore } from '@panova/framework/stores/auth'
import { HoverDropdownMenu } from '@panova/ui/components/ui-ext/hover-dropdown-menu'
import { PlainButton } from '@panova/ui/components/ui-ext/plain-button'
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from '@panova/ui/components/ui/dropdown-menu'
import { useEventBus } from '@vueuse/core'
import { computed, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAppUpdateNotice } from '../../composables/useAppUpdateNotice'
import UserProfile from './UserProfile.vue'

// 所有导航模式和移动端共用顶栏右侧的头像菜单
defineOptions({ name: 'UserMenu' })

const { t } = useI18n()

/** 当前语言由应用设置维护 */
const appStore = useAppStore()

/** 用户身份和设置权限决定菜单入口可见性 */
const authStore = useAuthStore()

const { route, goHome, hasMenuRoute, navigateTo, navigateInNamespace } = useNavigation()

/** 手动检查管理端是否有新版本 */
const { checkManually } = useAppUpdateNotice()

/** 首页挂载后通知对应工作区打开布局编辑 */
const layoutEditor = useEventBus(EDIT_DASHBOARD_LAYOUT)

/** 主题模式选项及切换动作 */
const { themeMode, themeItems, currentThemeIcon, setThemeMode } = useThemeMode()

/** 租户设置和平台设置定义分别校验权限 */
const canSettings = computed(() => authStore.isTenantWorkspace
  ? authStore.hasPerm('sys:tenant-setting:read')
  : authStore.hasPerm('sys:setting-definition:page'))

/**
 * 进入当前身份对应的设置页面
 */
function handleSettings() {
  navigateInNamespace(ROUTE_PATH.SETTING)
}

/** 退出当前登录会话并跳转到登录页 */
async function handleLogout() {
  await authStore.logout()
  navigateTo(ROUTE_PATH.LOGIN)
}

/** 从任意页面进入当前工作区的首页布局编辑 */
async function handleDashboardLayout() {
  const path = authStore.activeNamespace?.defaultPath

  if (!path || (route.path !== path && await goHome()))
    return
  await nextTick()
  if (route.path === path)
    layoutEditor.emit(path)
}

/** 打开当前登录用户的个人中心 */
function handleProfile() {
  navigateInNamespace(ROUTE_PATH.PROFILE)
}
</script>

<template>
  <!-- 顶栏右侧只显示头像；菜单向下展开、右对齐，箭头指向头像；Reka 会把箭头高度加进间距，面板与头像仍相距约 10px -->
  <HoverDropdownMenu class="w-48 rounded-lg" side="bottom" align="end" :side-offset="0" arrow>
    <template #trigger>
      <PlainButton
        :data-tour="TOUR_ANCHOR.ACCOUNT"
        class="row shrink-0 cursor-pointer rounded-lg"
        :aria-label="t('shell.userMenu.account')"
      >
        <UserProfile avatar-only />
      </PlainButton>
    </template>
    <DropdownMenuLabel class="p-0 font-normal">
      <div class="p-tight">
        <UserProfile />
      </div>
    </DropdownMenuLabel>
    <DropdownMenuSeparator />
    <DropdownMenuGroup>
      <DropdownMenuItem v-if="authStore.hasPerm('sys:user:me:profile')" @select="handleProfile">
        <UserCog class="size-4" />
        {{ t('nav.profile') }}
      </DropdownMenuItem>
      <DropdownMenuSub>
        <DropdownMenuSubTrigger>
          <Languages class="size-4" />
          {{ t('shell.userMenu.locale') }}
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent>
          <DropdownMenuItem
            v-for="option in LOCALE_OPTIONS"
            :key="option.value"
            @select="appStore.setLocale(option.value)"
          >
            {{ t(option.labelKey) }}
            <Check v-if="appStore.locale === option.value" class="ml-auto size-4" />
          </DropdownMenuItem>
        </DropdownMenuSubContent>
      </DropdownMenuSub>
      <!-- 主题切换从头像菜单展开：浅色、深色或跟随系统，当前项显示勾选 -->
      <DropdownMenuSub>
        <DropdownMenuSubTrigger>
          <component :is="currentThemeIcon" class="size-4" />
          {{ t('shell.userMenu.theme') }}
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent>
          <DropdownMenuItem
            v-for="item in themeItems"
            :key="item.value"
            @select="setThemeMode(item.value)"
          >
            <component :is="item.icon" class="size-4" />
            {{ item.label }}
            <Check v-if="themeMode === item.value" class="ml-auto size-4" />
          </DropdownMenuItem>
        </DropdownMenuSubContent>
      </DropdownMenuSub>
      <DropdownMenuItem v-if="hasMenuRoute('Dashboard')" @select="handleDashboardLayout">
        <PanelsTopLeft class="size-4" />
        {{ t('shell.userMenu.dashboardLayout') }}
      </DropdownMenuItem>
      <DropdownMenuItem v-if="canSettings" @select="handleSettings">
        <Settings class="size-4" />
        {{ t('shell.userMenu.settings') }}
      </DropdownMenuItem>
      <DropdownMenuItem @select="checkManually">
        <RefreshCw class="size-4" />
        {{ t('shell.appUpdate.check') }}
      </DropdownMenuItem>
    </DropdownMenuGroup>
    <DropdownMenuSeparator />
    <DropdownMenuItem @select="handleLogout">
      <LogOut class="size-4" />
      {{ t('nav.logout') }}
    </DropdownMenuItem>
  </HoverDropdownMenu>
</template>
