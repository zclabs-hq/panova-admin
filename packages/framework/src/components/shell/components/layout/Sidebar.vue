<script setup lang="ts">
import { ChevronRight, ExternalLink } from '@lucide/vue'
import { EmptyState } from '@panova/framework/components/feedback'
import { useDict } from '@panova/framework/composables/useDict'
import { useMenuLabel } from '@panova/framework/composables/useMenuLabel'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { DICT_TYPE } from '@panova/framework/enums'
import { useAppStore } from '@panova/framework/stores/app'
import { useMenuStore } from '@panova/framework/stores/menu'
import { HoverDropdownMenu } from '@panova/ui/components/ui-ext/hover-dropdown-menu'
import { DropdownMenuLabel, DropdownMenuSeparator } from '@panova/ui/components/ui/dropdown-menu'
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from '@panova/ui/components/ui/sidebar'
import { cn } from '@panova/ui/lib/cn'
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useMenuAccordion } from '../../composables/useMenuAccordion'
import { useNavMenu } from '../../composables/useNavMenu'
import { COLLAPSE_TRANSITION } from '../../utils/collapse-transition'
import NavMenuEntries from './NavMenuEntries.vue'
import SidebarCollapseButton from './SidebarCollapseButton.vue'
import SidebarLogo from './SidebarLogo.vue'
import SidebarNavSub from './SidebarNavSub.vue'

// 公共侧边栏：按菜单树渲染导航，折叠时改成悬浮下拉；也可以只渲染某个菜单项的下级，用作第二栏
defineOptions({ name: 'Sidebar' })

const props = withDefaults(defineProps<{
  /** 顶部显示 Logo；顶栏横跨整页、Logo 放在顶栏时关闭，移动端抽屉始终显示 */
  showLogo?: boolean
  /** 只渲染这个菜单项的下级，顶部显示它的名称；移动端忽略，抽屉里渲染完整菜单 */
  menuRoot?: App.MenuEntry
  /** 第一层里当前页面所在的那一项，用导航选中色标出；当前页面不在菜单里时为空 */
  activeKey?: string
  /** 收起方式：独立侧栏可以收成图标；放在图标栏右侧的第二栏由外层侧栏收起，自身不折叠 */
  collapsible?: 'icon' | 'none'
  /** 在只渲染下级时的顶部标题行行尾显示折叠按钮，折叠按钮不在顶栏时使用 */
  collapseButton?: boolean
  /** 移动端抽屉内容外层的类名，深色侧栏的作用域类名挂载于此；抽屉外层容器位于 `ui/sidebar` 内无法传入类名，桌面端由外壳加在侧栏容器上 */
  drawerClass?: string
}>(), {
  showLogo: true,
  collapsible: 'icon',
  collapseButton: false,
})

const { t } = useI18n()

/** 菜单标题有翻译键时使用当前语言 */
const { displayLabel } = useMenuLabel()

/** 打开菜单项的动作统一由它处理 */
const { closeMobileSidebar, openExternal, openPage, preloadPage } = useNavMenu()

const { route } = useNavigation()

/** 侧栏折叠状态决定目录采用内嵌还是悬浮导航；移动端是抽屉，忽略只渲染下级的设置 */
const { state, isMobile } = useSidebar()

/** 侧栏边缘的开关与顶栏按钮使用相同的操作名称 */
const railLabel = computed(() => state.value === 'collapsed'
  ? t('shell.sidebar.expand')
  : t('shell.sidebar.collapse'))

/** 导航样式取自应用外观设置 */
const appStore = useAppStore()

/** 导航分组和树形菜单来自当前用户权限 */
const menuStore = useMenuStore()

/** 菜单组编码转换为可读标签 */
const menuGroupDict = useDict(DICT_TYPE.MENU_GROUP)

/** 只渲染某一项下级的根节点，移动端始终渲染完整菜单 */
const subtreeRoot = computed(() => isMobile.value ? undefined : props.menuRoot)

/** 实际使用的收起方式；移动端使用抽屉，按可折叠侧栏渲染 */
const effectiveCollapsible = computed(() => isMobile.value ? 'icon' : props.collapsible)

/** 顶部是否显示 Logo */
const logoVisible = computed(() => isMobile.value || (props.showLogo && !subtreeRoot.value))

/** 要渲染的菜单分组；只渲染下级时合成一个没有标题的分组 */
const navGroups = computed<App.MenuGroup[]>(() => subtreeRoot.value
  ? [
      { label: '', items: subtreeRoot.value.children ?? [] },
    ]
  : menuStore.menuGroups)

/** 第一层同一时间只展开一个目录，当前页面所在的目录自动展开 */
const { openKey: expandedKey, toggle: toggleExpand } = useMenuAccordion(() => navGroups.value.flatMap(group => group.items))

// 移动端经菜单、Logo 或账号菜单跳转后都收起抽屉，不用再手动关闭
watch(() => route.fullPath, closeMobileSidebar)

/** 收起后菜单目录改用悬浮导航；第二栏自身不折叠，外层收起时整列隐藏 */
const isCollapsed = computed(() => effectiveCollapsible.value === 'icon' && state.value === 'collapsed')
</script>

<template>
  <!-- 侧边栏：顶部品牌 Logo 或下级标题，中间按菜单树渲染导航 -->
  <Sidebar :collapsible="effectiveCollapsible" :variant="appStore.settings.layout">
    <!-- 内容外层：移动端抽屉的深色侧栏 scope 加在这里，桌面端只负责撑满高度；作为第二栏被外层收起后宽度为 0 但节点还在，用 inert 让键盘和读屏跳过 -->
    <div
      :class="cn('col min-h-0 flex-1', props.drawerClass && cn(props.drawerClass, 'bg-sidebar text-sidebar-foreground'))"
      :inert="props.collapsible === 'none' && state === 'collapsed'"
    >
      <!-- 只渲染下级时：顶部一行显示所属菜单的名称，折叠按钮放在行尾；这一行和内容列的标签栏同高，顶栏横跨整页时两边对齐；收成图标时只剩折叠按钮 -->
      <SidebarHeader v-if="subtreeRoot">
        <div class="row h-control-prominent gap-tight group-data-[collapsible=icon]:justify-center">
          <p class="min-w-0 flex-1 truncate px-tight text-sm font-semibold group-data-[collapsible=icon]:hidden">
            {{ displayLabel(subtreeRoot.label) }}
          </p>
          <SidebarCollapseButton v-if="props.collapseButton" tooltip-side="right" />
        </div>
      </SidebarHeader>
      <!-- 顶部品牌区：Logo，折叠时只留图标 -->
      <!-- 折叠后补回横向内边距，使 Logo 与菜单图标保持居中 -->
      <SidebarHeader v-else-if="logoVisible">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" as-child class="group-data-[collapsible=icon]:px-1!">
              <SidebarLogo :collapsed="isCollapsed" />
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <!-- 导航主体：按菜单分组渲染，没有菜单时给空状态 -->
      <SidebarContent>
        <div v-if="navGroups.length === 0" class="p-tight">
          <EmptyState
            :text="t('nav.emptyMenu')"
            class="h-24 px-tight"
          />
        </div>
        <SidebarGroup v-for="group in navGroups" :key="group.label">
          <SidebarGroupLabel v-if="group.label" class="group-data-[collapsible=icon]:pointer-events-none" :aria-hidden="isCollapsed">
            {{ menuGroupDict.label(group.label) }}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem v-for="item in group.items" :key="item.key">
                <!-- 有下级的菜单：展开态显示子菜单，折叠态使用悬浮下拉菜单 -->
                <template v-if="item.children">
                  <template v-if="!isCollapsed">
                    <SidebarMenuButton
                      :tooltip="displayLabel(item.label)"
                      class="sidebar-nav-row"
                      :aria-expanded="expandedKey === item.key"
                      :data-state="expandedKey === item.key ? 'open' : 'closed'"
                      @click="toggleExpand(item.key)"
                    >
                      <component :is="item.icon" v-if="item.icon" aria-hidden="true" />
                      <span>{{ displayLabel(item.label) }}</span>
                      <ChevronRight
                        class="ml-auto transition-transform motion-reduce:transition-none"
                        :class="{ 'rotate-90': expandedKey === item.key }"
                        aria-hidden="true"
                      />
                    </SidebarMenuButton>
                    <Transition name="collapse" v-bind="COLLAPSE_TRANSITION">
                      <SidebarNavSub v-if="expandedKey === item.key" :items="item.children" />
                    </Transition>
                  </template>

                  <HoverDropdownMenu v-else side="right" align="start">
                    <template #trigger>
                      <SidebarMenuButton class="sidebar-nav-row" :aria-label="displayLabel(item.label)">
                        <component :is="item.icon" v-if="item.icon" aria-hidden="true" />
                        <span>{{ displayLabel(item.label) }}</span>
                      </SidebarMenuButton>
                    </template>
                    <DropdownMenuLabel>{{ displayLabel(item.label) }}</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <NavMenuEntries :items="item.children" />
                  </HoverDropdownMenu>
                </template>

                <!-- 没有下级的菜单：外链新窗口打开，内部路由直接跳转 -->
                <template v-else>
                  <SidebarMenuButton
                    v-if="item.linkUrl"
                    :tooltip="displayLabel(item.label)"
                    class="sidebar-nav-row"
                    @click="openExternal(item.linkUrl)"
                  >
                    <component :is="item.icon" v-if="item.icon" aria-hidden="true" />
                    <span>{{ displayLabel(item.label) }}</span>
                    <ExternalLink class="ml-auto size-3.5 text-muted-foreground" aria-hidden="true" />
                  </SidebarMenuButton>
                  <SidebarMenuButton
                    v-else-if="item.path"
                    :tooltip="displayLabel(item.label)"
                    :data-active="item.key === props.activeKey"
                    :aria-current="item.key === props.activeKey ? 'page' : undefined"
                    class="sidebar-nav-row"
                    @pointerenter="preloadPage(item.path!)"
                    @click="openPage(item.path!)"
                  >
                    <component :is="item.icon" v-if="item.icon" aria-hidden="true" />
                    <span>{{ displayLabel(item.label) }}</span>
                  </SidebarMenuButton>
                </template>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </div>
    <SidebarRail v-if="effectiveCollapsible === 'icon'" :aria-label="railLabel" :title="railLabel" />
  </Sidebar>
</template>
