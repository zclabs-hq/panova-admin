<script setup lang="ts">
import { provideTour } from '@panova/framework/components/tour'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { useIsDark } from '@panova/framework/composables/useTheme'
import { getNavDarkState, getNavMode, isHeaderSpanningPage } from '@panova/framework/constants/nav-mode'
import { getColorScheme } from '@panova/framework/constants/theme'
import { TOUR_ANCHOR } from '@panova/framework/constants/tour'
import { useAppStore } from '@panova/framework/stores/app'
import { useMenuStore } from '@panova/framework/stores/menu'
import { SidebarInset, SidebarProvider, Sidebar as UiSidebar } from '@panova/ui/components/ui/sidebar'
import { TooltipProvider } from '@panova/ui/components/ui/tooltip'
import { cn } from '@panova/ui/lib/cn'
import { useViewport } from '@panova/utils/composables/useViewport'
import { useElementSize } from '@vueuse/core'
import { computed, ref, useTemplateRef, watch } from 'vue'
import { findMenuTrail } from '../../utils/menu-path'
import { buildShellStructure, getShellDarkPlan } from '../../utils/shell-structure'
import AnnouncementBanner from '../announcement/AnnouncementBanner.vue'
import AnnouncementPopup from '../announcement/AnnouncementPopup.vue'
import TenantSubscriptionBanner from '../announcement/TenantSubscriptionBanner.vue'
import Header from './Header.vue'
import MultiTab from './MultiTab.vue'
import NavRail from './NavRail.vue'
import Sidebar from './Sidebar.vue'

// 按导航模式组合侧栏、顶栏与内容区，移动端统一使用侧栏抽屉
defineOptions({ name: 'ShellLayout' })

/** 内容区插槽 */
defineSlots<{
  /** 内容出口，切换导航模式时保持节点位置以保留页面缓存 */
  default: () => unknown
}>()

/** 图标栏宽度，写进 `--sidebar-width-icon`，`NavRail` 从变量读，只有这一份 */
const RAIL_WIDTH = '4.5rem'

/** `ui/sidebar` 给嵌入式、浮动式侧栏卡片四周留的 `p-2`，左右两侧加起来的宽度 */
const SIDEBAR_GUTTER = 'var(--spacing) * 4'

/** 浮动式卡片左右两条边框加起来的宽度 */
const FLOATING_BORDER = '2px'

/** 仅有图标栏时的展开宽度，包含布局留白和浮动式边框，避免切换时裁边 */
const RAIL_ONLY_WIDTH: Record<App.LayoutMode, string> = {
  sidebar: RAIL_WIDTH,
  inset: `calc(${RAIL_WIDTH} + ${SIDEBAR_GUTTER})`,
  floating: `calc(${RAIL_WIDTH} + ${SIDEBAR_GUTTER} + ${FLOATING_BORDER})`,
}

/** 树形侧栏收起后的内容列偏移，包含对应布局的留白，占位不含浮动式边框 */
const COLLAPSED_CONTENT_OFFSET: Record<App.LayoutMode, string> = {
  sidebar: 'var(--sidebar-width-icon)',
  inset: `calc(var(--sidebar-width-icon) + ${SIDEBAR_GUTTER} + var(--spacing) * 2)`,
  floating: `calc(var(--sidebar-width-icon) + ${SIDEBAR_GUTTER})`,
}

/** 顶栏里 Logo 区左缘离页面左缘的距离：经典、嵌入式只有顶栏的内边距；浮动式的顶栏是一张卡片，再加它的外边距和边框 */
const HEADER_LOGO_OFFSET: Record<App.LayoutMode, string> = {
  sidebar: 'var(--spacing-tight)',
  inset: 'var(--spacing-tight)',
  floating: 'calc(var(--spacing-tight) * 2 + 1px)',
}

/** 顶栏横跨整页时从其下方排列侧栏，并覆盖侧栏默认高度及嵌入式顶部留白 */
const SPANNING_SIDEBAR_CLASS = 'top-(--header-height) h-[calc(100svh-var(--header-height))] group-data-[variant=inset]:pt-0'

/** 导航模式、导航样式和多标签页开关取自界面偏好 */
const appStore = useAppStore()

// 顶栏导览菜单和各页面共用一个导览入口，同一时间只运行一条导览
provideTour()

/** 图标栏、第二栏和顶栏横排的菜单树 */
const menuStore = useMenuStore()

const { route } = useNavigation()

/** 外壳在 `SidebarProvider` 外面，不能用 `useSidebar`，直接按同一个断点判断移动端 */
const { isMobile } = useViewport()

/** 横跨整页的顶栏连同上方的公告横幅，量出高度让侧栏下移 */
const topRef = useTemplateRef<HTMLElement>('top')

/** 顶栏加横幅的高度，含边框和内边距 */
const { height: topHeight } = useElementSize(topRef, undefined, { box: 'border-box' })

/** 桌面端顶栏横跨整页 */
const headerSpanning = computed(() => !isMobile.value && isHeaderSpanningPage(appStore.settings))

/** 当前页面所在的一级、二级、三级菜单；页面不在菜单里时为空 */
const matchedTrail = computed(() => findMenuTrail(menuStore.menuTree, route.path))

/** 最近一次命中的菜单路径，非菜单页面沿用它保持布局宽度 */
const lastTrail = ref<App.MenuEntry[]>([])

watch(matchedTrail, (trail) => {
  if (trail.length)
    lastTrail.value = trail
}, { immediate: true })

/** 桌面树形侧栏宽度，覆盖 ui/sidebar 默认值；移动抽屉保持组件内置宽度 */
const sidebarWidth = computed(() => `${appStore.settings.sidebarWidth}rem`)

/** 各区域显示与否及其菜单项；未知的模式取值按侧边单栏处理 */
const structure = computed(() => buildShellStructure({
  mode: getNavMode(appStore.settings.navMode),
  isMobile: isMobile.value,
  trail: matchedTrail.value,
  lastTrail: lastTrail.value,
  menuTree: menuStore.menuTree,
}))

/** 嵌入式且桌面端没有侧边导航：`SidebarInset` 没有相邻侧栏，`peer-data-[variant=inset]` 不生效，外壳底色和内容卡片由这里补上 */
const insetWithoutSideNav = computed(() => !isMobile.value && !structure.value.sideNavVisible && appStore.settings.layout === 'inset')

/** 侧边单栏加顶栏占满宽度：顶栏里的 Logo 和侧栏对齐 */
const logoAlignSidebar = computed(() => headerSpanning.value && !structure.value.topMode)

/** 深色导航只在浅色主题下生效，深色主题下导航本来就是深色 */
const isDark = useIsDark()

/** 各导航容器是否深色，以及深色作用域加在哪一层；深色开关的生效值和偏好控件共用同一个纯函数 */
const darkPlan = computed(() => getShellDarkPlan({
  layout: appStore.settings.layout,
  navDark: getNavDarkState(appStore.settings),
  isDark: isDark.value,
  isMobile: isMobile.value,
  headerSpanning: headerSpanning.value,
  sideNavVisible: structure.value.sideNavVisible,
}))

/** 当前配色的预设名，深色导航区域用它的深色版本 */
const schemePreset = computed(() => getColorScheme(appStore.settings.colorScheme).preset)

/** 深色导航区域：套上当前配色的深色版本 */
const darkScope = computed(() => `theme-scope scheme-${schemePreset.value} dark`)

/** 侧栏深色外观，经典式去边框，浮动式去阴影 */
const sidebarDarkClass = computed(() => cn(
  darkPlan.value.sidebarScoped && cn(darkScope.value, 'text-sidebar-foreground'),
  darkPlan.value.sidebarScoped && appStore.settings.layout === 'sidebar' && 'group-data-[side=left]:border-r-0',
  darkPlan.value.floatingFlat && '*:data-[sidebar=sidebar]:shadow-none',
))

/** 顶栏自身的深色作用域 */
const headerDarkScope = computed(() => darkPlan.value.headerScoped ? darkScope.value : undefined)

/** 横排菜单的下拉菜单跟着顶栏变深：它传送到 `body`，顶栏或外层布局的主题作用域均不覆盖它，只要顶栏深色就单独传 */
const headerMenuDarkScope = computed(() => darkPlan.value.header ? darkScope.value : undefined)

/**
 * 按布局补充内容列间距、圆角与明暗外观
 * 顶栏下的标签栏单独留白，图标栏已提供的间距不重复叠加
 */
const insetClass = computed(() => {
  // 外壳启用深色背景时，主体区域仍沿用当前浅色配色
  const lightScope = darkPlan.value.shell && `theme-scope scheme-${schemePreset.value} text-foreground`

  const tabsGap = headerSpanning.value && appStore.settings.multiTabVisible && 'pt-tight'

  if (insetWithoutSideNav.value) {
    return cn(
      tabsGap,
      darkPlan.value.shell
        ? cn(lightScope, 'ml-tight overflow-hidden rounded-tl-xl shadow-sm')
        : 'm-tight mt-0 overflow-hidden rounded-xl shadow-sm',
    )
  }

  return cn(
    headerSpanning.value && 'md:peer-data-[variant=inset]:mt-0',
    structure.value.railLayout && 'md:peer-data-[variant=inset]:peer-data-[state=collapsed]:ml-0',
    tabsGap,
    lightScope,
    darkPlan.value.shell && 'md:peer-data-[variant=inset]:mr-0 md:peer-data-[variant=inset]:mb-0 md:peer-data-[variant=inset]:rounded-none md:peer-data-[variant=inset]:rounded-tl-xl',
  )
})

/** 外壳尺寸变量，统一提供侧栏宽度、跨页顶栏高度及 Logo 对齐宽度 */
const shellStyle = computed(() => {
  const style: Record<string, string> = {}

  if (structure.value.railLayout) {
    style['--sidebar-width-icon'] = RAIL_WIDTH
    style['--sidebar-width'] = structure.value.secondColumn
      ? `calc(${RAIL_WIDTH} + ${sidebarWidth.value})`
      : RAIL_ONLY_WIDTH[appStore.settings.layout]
  }
  else {
    style['--sidebar-width'] = sidebarWidth.value
  }
  if (headerSpanning.value)
    style['--header-height'] = `${topHeight.value}px`
  if (logoAlignSidebar.value) {
    style['--logo-width-expanded'] = `calc(var(--sidebar-width) - ${HEADER_LOGO_OFFSET[appStore.settings.layout]})`
    style['--logo-width-collapsed'] = `calc(${COLLAPSED_CONTENT_OFFSET[appStore.settings.layout]} - ${HEADER_LOGO_OFFSET[appStore.settings.layout]})`
  }

  return style
})
</script>

<template>
  <!-- 顶栏横跨整页时纵向排列：上面是顶栏，下面是侧栏和内容列 -->
  <SidebarProvider
    :class="cn('h-svh overflow-hidden', headerSpanning && 'flex-col', insetWithoutSideNav && 'bg-sidebar', darkPlan.shell && cn(darkScope, 'text-foreground'))"
    :style="shellStyle"
  >
    <!-- SidebarProvider 自带的 TooltipProvider 会盖掉全局设置；这里补回只响应键盘焦点，抽屉、弹窗关闭把焦点还给按钮时不弹提示 -->
    <TooltipProvider :delay-duration="0" ignore-non-keyboard-focus>
      <!-- 横跨整页的顶栏：公告横幅也跟着横跨整页；侧边单栏的 Logo 宽度和侧栏对齐，折叠按钮只在这里；层级高于侧栏和内容区，下拉面板不被遮住 -->
      <div v-if="headerSpanning" ref="top" class="relative z-20 shrink-0">
        <AnnouncementBanner />
        <TenantSubscriptionBanner />
        <Header
          span-page
          :dark-scope="headerDarkScope"
          :flat="darkPlan.floatingFlat"
          :logo-align-sidebar="logoAlignSidebar"
          :collapse-button="structure.headerCollapseButton"
          :nav="structure.headerNav"
          :nav-dark-scope="headerMenuDarkScope"
        />
      </div>

      <!-- 侧栏和内容列，所有模式共用这一层，切换模式时内容区节点不重建 -->
      <!-- isolate 把内容区里表格吸顶表头这类 z-index 关在这一层，顶栏的下拉面板不使用 Portal，否则会被它们遮住 -->
      <div class="isolate flex min-h-0 w-full flex-1">
        <!-- 有图标栏：外层侧栏可收成图标，里面图标栏和第二栏都不折叠，收起时只剩图标栏；浮动式两栏在同一张卡片里，裁掉圆角外的底色 -->
        <UiSidebar
          v-if="structure.railLayout"
          collapsible="icon"
          :variant="appStore.settings.layout"
          :data-tour="TOUR_ANCHOR.SIDE_NAV"
          :class="cn('overflow-hidden *:data-[sidebar=sidebar]:flex-row *:data-[sidebar=sidebar]:overflow-hidden', headerSpanning && SPANNING_SIDEBAR_CLASS, sidebarDarkClass)"
        >
          <NavRail
            :items="structure.railItems"
            :active-key="structure.railActiveKey"
            :logo="!structure.topMode"
            :divided="structure.secondColumn"
            :collapse-button="structure.topMode && structure.secondColumn"
          />
          <Sidebar
            v-if="structure.secondColumn"
            :menu-root="structure.secondRoot"
            :active-key="structure.sidebarActiveKey"
            collapsible="none"
            class="w-auto min-w-0 flex-1"
          />
        </UiSidebar>
        <!-- 树形侧栏：顶栏横跨整页时从顶栏下方开始，Logo 已在顶栏里；顶部单栏只放当前一级的下级，折叠按钮在顶部标题行 -->
        <Sidebar
          v-else-if="structure.sidebarVisible"
          :show-logo="!headerSpanning"
          :menu-root="structure.sidebarRoot"
          :active-key="structure.sidebarActiveKey"
          :collapse-button="structure.topMode"
          :drawer-class="isMobile && darkPlan.sidebar ? darkScope : undefined"
          :data-tour="isMobile ? undefined : TOUR_ANCHOR.SIDE_NAV"
          :class="cn(headerSpanning && SPANNING_SIDEBAR_CLASS, sidebarDarkClass)"
        />

        <SidebarInset :class="cn('min-h-0 overflow-hidden', insetClass)">
          <!-- 顶栏在内容列上方：有公告时横幅在顶栏上方；身份和代入标识在顶栏右侧 -->
          <template v-if="!headerSpanning">
            <AnnouncementBanner />
            <TenantSubscriptionBanner />
            <Header
              :dark-scope="headerDarkScope"
              :flat="darkPlan.floatingFlat"
              :collapse-button="structure.headerCollapseButton"
              :nav="structure.headerNav"
              :nav-dark-scope="headerMenuDarkScope"
            />
          </template>
          <MultiTab v-if="appStore.settings.multiTabVisible" />
          <!-- 内容区：由 layout 放入错误边界和页面出口 -->
          <div :data-tour="TOUR_ANCHOR.PAGE_CONTENT" class="relative col min-h-0 flex-1 overflow-hidden">
            <slot />
          </div>
        </SidebarInset>
      </div>
      <AnnouncementPopup />
    </TooltipProvider>
  </SidebarProvider>
</template>
