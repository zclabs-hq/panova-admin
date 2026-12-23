<script setup lang="ts">
import type { HeaderNavConfig } from '../../utils/shell-structure'
import { MY_MESSAGE_PERMISSION } from '@panova/framework/constants'
import { useAppStore } from '@panova/framework/stores/app'
import { useAuthStore } from '@panova/framework/stores/auth'
import { Separator } from '@panova/ui/components/ui/separator'
import { useSidebar } from '@panova/ui/components/ui/sidebar'
import { cn } from '@panova/ui/lib/cn'
import { computed } from 'vue'
import TaskEntry from '../header/background-task/TaskEntry.vue'
import FullscreenToggle from '../header/FullscreenToggle.vue'
import HeaderEnv from '../header/HeaderEnv.vue'
import HeaderIdentity from '../header/HeaderIdentity.vue'
import HeaderSupport from '../header/HeaderSupport.vue'
import NotificationBell from '../header/notifications/NotificationBell.vue'
import SearchTrigger from '../header/SearchTrigger.vue'
import UserMenu from '../user/UserMenu.vue'
import Breadcrumb from './Breadcrumb.vue'
import HeaderNav from './HeaderNav.vue'
import SidebarCollapseButton from './SidebarCollapseButton.vue'
import SidebarLogo from './SidebarLogo.vue'

// 公共顶栏，按导航模式展示 Logo、面包屑和菜单，并提供身份、任务及账号入口
defineOptions({ name: 'Header' })

const props = withDefaults(defineProps<{
  /** 顶栏横跨整页：左侧显示 Logo，按导航样式画分隔线、去掉底色或画成独立卡片；在内容列上方时跟着内容区，不另加外观 */
  spanPage?: boolean
  /** 深色顶栏的 scope 类名，传入时顶栏改用 `sidebar` 底色；只在浅色主题下传，嵌入式横跨整页时跟着外壳一起变深，不单独传 */
  darkScope?: string
  /** 浮动式有深色导航时去掉卡片阴影 */
  flat?: boolean
  /** Logo 对齐侧栏时的展开与收起宽度，由外壳尺寸变量提供 */
  logoAlignSidebar?: boolean
  /** 显示侧栏折叠按钮；移动端外壳总是传 true，抽屉触发器照常显示 */
  collapseButton?: boolean
  /** 顶栏横排菜单的参数，占用左侧区域和工具区之间剩下的宽度；没有横排菜单时不传 */
  nav?: HeaderNavConfig
  /** 横排菜单下拉的深色主题类名，见 `HeaderNav` 的 `darkScope` */
  navDarkScope?: string
}>(), {
  spanPage: false,
  flat: false,
  logoAlignSidebar: false,
  collapseButton: true,
})

/** 全局搜索入口按应用设置显示 */
const appStore = useAppStore()

/** 没有我的消息权限时不显示铃铛，也不建立提醒连接 */
const authStore = useAuthStore()

/** 全屏入口只在桌面端显示，和侧栏对齐的 Logo 跟着侧栏展开收起 */
const { isMobile, state } = useSidebar()

/** 横排菜单有菜单项时，面包屑只留当前页、搜索收成图标按钮，把宽度让给菜单 */
const hasNavItems = computed(() => Boolean(props.nav?.items.length))

/** 侧栏收成图标时，和侧栏对齐的 Logo 也只留图形 */
const logoCollapsed = computed(() => props.logoAlignSidebar && state.value === 'collapsed')

/** Logo 区的宽度类名：和侧栏对齐时读外壳算好的展开、收起两种宽度，否则只留右侧间距 */
const logoWidthClass = computed(() => {
  if (!props.logoAlignSidebar)
    return 'pr-base'

  return logoCollapsed.value ? 'w-(--logo-width-collapsed)' : 'w-(--logo-width-expanded)'
})

/**
 * 深色顶栏使用卡片外观并与内容列对齐，浮动式额外显示边框
 * 仅显示标签页时增加下边距，避免与 PageMain 的间距叠加
 */
const darkCard = computed(() => Boolean(props.darkScope) && !props.spanPage)

/** 深色顶栏卡片的外边距、圆角和边框 */
const darkCardClass = computed(() => darkCard.value && cn(
  'mx-tight mt-tight rounded-lg',
  appStore.settings.layout === 'floating' && 'border',
  appStore.settings.multiTabVisible && 'mb-tight',
))

/** 横跨整页时各导航样式的外观：经典贴边加分隔线，嵌入式铺在外壳底色上，浮动式是独立卡片 */
const SPAN_PAGE_CLASS: Record<App.LayoutMode, string> = {
  sidebar: 'border-b',
  inset: 'bg-transparent backdrop-blur-none',
  floating: 'm-tight mb-0 rounded-lg border shadow-sm',
}
</script>

<template>
  <!-- 在内容列上方且关闭标签栏时去掉底部内边距，避免和内容区 PageMain 的上内边距叠成双倍间距；横跨整页或画成卡片时下方不直接接内容，保留内边距 -->
  <!-- 顶栏保持单行，窄屏面包屑收起上级路径 -->
  <header
    :class="cn(
      'row shrink-0 flex-nowrap gap-tight bg-background/95 p-tight backdrop-blur',
      !props.spanPage && !darkCard && !appStore.settings.multiTabVisible && 'pb-0',
      props.spanPage && SPAN_PAGE_CLASS[appStore.settings.layout],
      props.darkScope && cn(props.darkScope, 'bg-sidebar text-foreground'),
      darkCardClass,
      props.flat && 'shadow-none',
    )"
  >
    <!-- Logo：顶栏横跨整页时放在最左侧；和侧栏对齐时宽度随侧栏展开收起变化 -->
    <div
      v-if="props.spanPage"
      class="row shrink-0 px-tight transition-[width] duration-200 ease-linear"
      :class="logoWidthClass"
    >
      <SidebarLogo :collapsed="logoCollapsed" />
    </div>
    <!-- 左侧：侧栏收缩开关和面包屑；横排菜单有菜单项时只占自身宽度，剩下的给菜单 -->
    <div :class="cn('row min-w-0 gap-tight', hasNavItems ? 'shrink-0' : 'flex-1')">
      <SidebarCollapseButton v-if="props.collapseButton" />
      <Separator v-if="props.collapseButton" orientation="vertical" class="h-4!" />
      <Breadcrumb :compact="hasNavItems" />
    </div>
    <!-- 横排菜单：占用剩下的宽度，放不下的项由菜单自己收进「更多」；没有菜单项时显示空菜单文案 -->
    <div v-if="props.nav" :class="cn('row min-w-0', hasNavItems && 'flex-1')">
      <HeaderNav v-bind="props.nav" :dark-scope="props.navDarkScope" />
    </div>
    <!-- 右侧工具区；语言、主题与系统设置在最右侧的账号菜单里 -->
    <div class="ml-auto row max-w-full min-w-0 shrink-0 flex-nowrap gap-tight">
      <HeaderEnv />
      <HeaderIdentity />
      <SearchTrigger v-if="appStore.settings.searchVisible" :icon-only="hasNavItems" />
      <TaskEntry />
      <NotificationBell v-if="authStore.hasPerm(MY_MESSAGE_PERMISSION)" />
      <HeaderSupport />
      <FullscreenToggle v-if="!isMobile" />
      <UserMenu />
    </div>
  </header>
</template>
