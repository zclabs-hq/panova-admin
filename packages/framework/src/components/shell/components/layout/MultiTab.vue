<script setup lang="ts">
import type { MultiTabEntry } from '@panova/framework/stores/multi-tab'
import { ChevronDown, LoaderCircle, Pin, X } from '@lucide/vue'
import { useMenuLabel } from '@panova/framework/composables/useMenuLabel'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { getMultiTabMode } from '@panova/framework/constants/multi-tab'
import { TOUR_ANCHOR } from '@panova/framework/constants/tour'
import { useAppStore } from '@panova/framework/stores/app'
import { useMultiTabStore } from '@panova/framework/stores/multi-tab'
import { useRouteLoadingStore } from '@panova/framework/stores/route-loading'
import { VueDraggable } from '@panova/ui/components/ui-ext/draggable'
import { PlainButton } from '@panova/ui/components/ui-ext/plain-button'
import { Button } from '@panova/ui/components/ui/button'
import { ContextMenu, ContextMenuTrigger } from '@panova/ui/components/ui/context-menu'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@panova/ui/components/ui/dropdown-menu'
import { Separator } from '@panova/ui/components/ui/separator'
import { cn } from '@panova/ui/lib/cn'
import { getIcon } from '@panova/ui/lib/icons'
import { useEventListener, usePreferredReducedMotion } from '@vueuse/core'
import { computed, onMounted, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useMultiTabGroups } from '../../composables/useMultiTabGroups'
import MultiTabContextMenu from './MultiTabContextMenu.vue'

// 管理已打开页面的切换、关闭、固定和拖动排序
defineOptions({ name: 'MultiTab' })

const { t } = useI18n()

const { closeTab, navigateTo, route } = useNavigation()

/** 已打开、固定和当前标签由标签页状态维护 */
const tabStore = useMultiTabStore()

/** 取消加载时撤回页面切换状态 */
const routeLoadingStore = useRouteLoadingStore()

/** 标签列表，在这一层横向滚动 */
const tabListRef = useTemplateRef<HTMLElement>('tabList')

/** 拖拽、中键关闭和外观模式读取用户设置 */
const appStore = useAppStore()

/** 标签标题有翻译键时使用当前语言 */
const { displayLabel } = useMenuLabel()

/** 尊重用户的减少动态效果偏好 */
const reducedMotion = usePreferredReducedMotion()

/** 标签拖拽是否在当前偏好中启用 */
const draggable = computed(() => appStore.settings.multiTabDraggable)

/** 当前生效的标签外观预设，由外观模式清单驱动 */
const tabMode = computed(() => getMultiTabMode(appStore.settings.multiTabMode))

/** 是否显示快捷序号并响应 Alt 加数字 */
const numbered = computed(() => appStore.settings.multiTabNumbered)

/** 拖拽排序的动画时长，减少动态效果时不播放 */
const dragAnimation = computed(() => reducedMotion.value === 'reduce'
  ? 0
  : 150)

/** 按一级菜单分组、收起分组、快捷序号和拖拽分段 */
const {
  grouped,
  collapsedGroupKeys,
  renderedGroups,
  shownTabs,
  tabNumbers,
  listedTabs,
  isGroupCollapsed,
  shownTabsOf,
  toggleGroup,
  dragZoneOf,
} = useMultiTabGroups()

/**
 * 判断标签是不是当前显示的页面；页面切换未完成时按正在打开的页面算
 *
 * @param path 标签路径
 */
function isActiveTab(path: string): boolean {
  return path === tabStore.displayActiveTabPath
}

/**
 * 点击标签页时切换到对应路由
 *
 * @param path 要处理的页面路径
 */
function handleTabClick(path: string) {
  if (tabStore.pendingTabPath && path === tabStore.activeTabPath) {
    handleCancelPendingNavigation()
    return
  }
  if (tabStore.pendingTabPath && path === tabStore.displayActiveTabPath)
    return
  if (tabStore.activeTabPath !== path)
    navigateTo(path)
}

/**
 * 关闭标签页；关闭当前页时由统一导航切到来源页签、相邻页签或首页
 * @param path 需要关闭的标签页路径
 */
function handleCloseCurrent(path: string) {
  if (tabStore.isTabPending(path))
    handleCancelPendingNavigation()
  void closeTab(path)
}

/** 清除加载提示，并重新导航到当前页以取消尚未完成的跳转 */
function handleCancelPendingNavigation() {
  routeLoadingStore.finishRouteLoading()
  void navigateTo(route.fullPath)
}

/** 新建或激活页签后只调整列表横向滚动，不移动页面内容 */
function scrollActiveTab() {
  // 1. 找到当前页签及其滚动容器，尚未渲染时不调整位置
  const list = tabListRef.value

  if (!list)
    return

  // 正式页签和临时页签使用相同的路径标记
  const activeTab = Array.from(list.querySelectorAll<HTMLElement>('[data-tab-path]'))
    .find(element => element.dataset.tabPath === tabStore.displayActiveTabPath)

  if (!activeTab)
    return

  // 按当前外观预留边缘留白，只调整横向位置
  const listBounds = list.getBoundingClientRect()

  const tabBounds = activeTab.getBoundingClientRect()

  // 滚动留白由外观预设指定，随界面尺寸一起缩放
  const listStyle = getComputedStyle(list)

  const visibleLeft = listBounds.left + (Number.parseFloat(listStyle.scrollPaddingLeft) || 0)

  const visibleRight = listBounds.right - (Number.parseFloat(listStyle.scrollPaddingRight) || 0)

  if (tabBounds.left < visibleLeft)
    list.scrollBy({ left: tabBounds.left - visibleLeft, behavior: 'auto' })
  else if (tabBounds.right > visibleRight)
    list.scrollBy({ left: tabBounds.right - visibleRight, behavior: 'auto' })
}

// DOM 更新后再定位；临时反馈撤回时也让原页签回到可见区域
watch(
  [
    () => tabStore.displayActiveTabPath,
    () => tabStore.tabs.length,
    grouped,
    collapsedGroupKeys,
  ],
  scrollActiveTab,
  { flush: 'post' },
)
onMounted(scrollActiveTab)

/**
 * 鼠标中键按用户偏好关闭标签页
 *
 * @param path 要处理的页面路径
 */
function handleMiddleClose(path: string) {
  if (!appStore.settings.multiTabMiddleClose)
    return
  handleCloseCurrent(path)
}

/**
 * 限制拖拽只能在同一段内移动，分段规则见 `dragZoneOf`
 * @param evt 拖拽库提供的源标签和目标标签
 * @param evt.dragged 当前正在移动的标签节点
 * @param evt.related 指针所在的目标标签节点
 */
function handleDragMove(evt: { dragged: HTMLElement, related: HTMLElement }) {
  const draggedZone = evt.dragged?.dataset?.dragZone

  const relatedZone = evt.related?.dataset?.dragZone

  if (draggedZone == null || relatedZone == null)
    return false
  return draggedZone === relatedZone
}

/**
 * 组内拖拽后，按各组顺序拼回完整的标签顺序，再由标签状态把固定标签排到前面
 *
 * @param key 发生拖拽的分组标识
 * @param next 拖拽后的组内顺序
 */
function handleGroupReorder(key: string, next: MultiTabEntry[]) {
  tabStore.reorderTabs(renderedGroups.value.flatMap(group => group.key === key
    ? next
    : group.tabs))
}

/**
 * 判断按键是否发生在输入位置或弹层里；macOS 上 Option 加数字用于输入特殊字符，这些位置不响应页签快捷键
 *
 * @param target 键盘事件的目标
 */
function isShortcutBlocked(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement))
    return false
  return target.isContentEditable
    || Boolean(target.closest('input, textarea, select, [role="dialog"], [role="alertdialog"]'))
}

// Alt 加数字切到对应序号的标签；按物理键位判断，macOS 上 Option 改写了 key 也能识别
useEventListener(window, 'keydown', (event: KeyboardEvent) => {
  if (!numbered.value || !event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.repeat)
    return

  const digit = /^(?:Digit|Numpad)([1-9])$/.exec(event.code)?.[1]

  if (!digit || isShortcutBlocked(event.target))
    return

  const tab = shownTabs.value[Number(digit) - 1]

  if (!tab)
    return
  event.preventDefault()
  handleTabClick(tab.path)
})
</script>

<template>
  <!-- 多标签页栏：横向展示已打开页面，支持拖动排序和右键菜单，右侧提供溢出菜单 -->
  <div class="row shrink-0 gap-tight bg-background px-tight" :class="tabMode.barClass">
    <!-- 标签列表：横向滚动；分组时每组一段，不分组时整条只有一段 -->
    <div
      ref="tabList"
      :data-tour="TOUR_ANCHOR.TABS"
      class="scrollbar-none row min-w-0 flex-1 overflow-x-auto"
      :class="grouped ? tabMode.groupedListClass : tabMode.listClass"
    >
      <template v-for="(group, groupIndex) in renderedGroups" :key="group.key">
        <Separator
          v-if="grouped && tabMode.groupDivided && groupIndex > 0"
          orientation="vertical"
          class="self-center data-[orientation=vertical]:h-3.5"
        />
        <!-- 每段一个拖拽列表，标签只能在段内移动；组名不参与拖拽 -->
        <VueDraggable
          :model-value="shownTabsOf(group)"
          :disabled="!draggable || !!tabStore.pendingTabPath || isGroupCollapsed(group)"
          :animation="dragAnimation"
          :move="handleDragMove"
          draggable="[data-tab-path]"
          ghost-class="opacity-40"
          drag-class="cursor-grabbing!"
          class="items-[inherit] flex shrink-0 gap-1 self-stretch"
          :class="grouped && tabMode.groupClass"
          @update:model-value="(next: MultiTabEntry[]) => handleGroupReorder(group.key, next)"
        >
          <PlainButton
            v-if="group.label"
            :aria-expanded="!isGroupCollapsed(group)"
            class="row shrink-0 gap-1 rounded-md px-tight text-xs font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground motion-reduce:transition-none"
            :class="tabMode.groupLabelClass"
            @click="toggleGroup(group.key)"
          >
            <ChevronDown
              aria-hidden="true"
              class="size-3.5 shrink-0 transition-transform motion-reduce:transition-none"
              :class="{ '-rotate-90': isGroupCollapsed(group) }"
            />
            <span class="leading-none">{{ group.label }}</span>
            <span
              v-if="isGroupCollapsed(group)"
              class="row-center h-4 min-w-4 rounded-full px-1 text-xs leading-none text-foreground"
              :class="tabMode.groupCountClass"
            >
              {{ group.tabs.length }}
            </span>
          </PlainButton>
          <ContextMenu v-for="tab in shownTabsOf(group)" :key="tab.path">
            <ContextMenuTrigger as-child>
              <PlainButton
                :data-drag-zone="dragZoneOf(tab)"
                :data-tab-path="tab.path"
                :aria-busy="tabStore.isTabPending(tab.path)"
                class="group row shrink-0 gap-tight px-base text-xs transition-all select-none motion-reduce:transition-none"
                :class="[
                  tabMode.tabClass,
                  isActiveTab(tab.path) ? tabMode.activeTabClass : tabMode.inactiveTabClass,
                  draggable ? 'cursor-grab' : 'cursor-pointer',
                ]"
                @click="handleTabClick(tab.path)"
                @mousedown.middle.prevent
                @auxclick.middle.prevent.stop="handleMiddleClose(tab.path)"
              >
                <LoaderCircle v-if="tabStore.isTabPending(tab.path)" aria-hidden="true" class="size-4 shrink-0 motion-safe:animate-spin" />
                <!-- 快捷序号代替图标，提示 Alt 加几能切到这里 -->
                <span
                  v-else-if="numbered && tabNumbers.has(tab.path)"
                  aria-hidden="true"
                  class="row-center size-4 shrink-0 rounded-sm border font-mono text-xs leading-none font-medium"
                  :class="isActiveTab(tab.path)
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border text-muted-foreground'"
                >
                  {{ tabNumbers.get(tab.path) }}
                </span>
                <Pin v-else-if="tab.pinned" class="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <component :is="getIcon(tab.icon)" v-else-if="tab.icon" class="size-4 shrink-0 opacity-60" aria-hidden="true" />
                <span class="max-w-28 truncate leading-none">{{ displayLabel(tab.title) }}</span>
                <span
                  v-if="!tab.pinned"
                  class="row-center size-4.5 shrink-0 cursor-pointer rounded-sm opacity-0 transition-opacity group-hover:opacity-50 hover:bg-foreground/10 hover:opacity-100!"
                  :class="{ 'opacity-50': isActiveTab(tab.path) }"
                  @click.stop="handleCloseCurrent(tab.path)"
                >
                  <X class="size-3.5" aria-hidden="true" />
                </span>
              </PlainButton>
            </ContextMenuTrigger>

            <!-- 右键菜单：刷新、固定、按方向批量关闭等操作 -->
            <MultiTabContextMenu :tab="tab" @close="handleCloseCurrent(tab.path)" />
          </ContextMenu>
        </VueDraggable>
      </template>
      <!-- 临时页签不参与拖拽、关闭范围、持久化或 KeepAlive；分组时自成一段 -->
      <div
        v-if="tabStore.pendingNewTab"
        class="items-[inherit] flex shrink-0 self-stretch"
        :class="grouped && tabMode.groupClass"
      >
        <div
          :data-tab-path="tabStore.pendingNewTab.path"
          aria-busy="true"
          class="group row shrink-0 gap-tight px-base text-xs select-none"
          :class="[tabMode.tabClass, tabMode.activeTabClass]"
        >
          <LoaderCircle aria-hidden="true" class="size-4 shrink-0 motion-safe:animate-spin" />
          <span class="max-w-28 truncate leading-none">{{ displayLabel(tabStore.pendingNewTab.title) }}</span>
          <PlainButton
            :aria-label="t('common.cancel')"
            class="row-center size-4.5 shrink-0 cursor-pointer rounded-sm opacity-50 hover:bg-foreground/10 hover:opacity-100"
            @click="handleCancelPendingNavigation"
          >
            <X class="size-3.5" aria-hidden="true" />
          </PlainButton>
        </div>
      </div>
    </div>
    <!-- 右侧溢出下拉：标签放不下时，用列表查看和切换；容器复用当前外观预设 -->
    <div class="row shrink-0" :class="tabMode.listClass">
      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <Button :data-tour="TOUR_ANCHOR.TAB_LIST" variant="ghost" size="sm" :class="cn('gap-1 px-tight text-muted-foreground/80 has-[>svg]:px-tight', tabMode.tabClass)">
            <ChevronDown class="size-3.5" aria-hidden="true" />
            <span class="min-w-4 text-center text-xs">{{ tabStore.tabs.length }}</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" class="w-44">
          <VueDraggable
            :model-value="listedTabs"
            :disabled="!draggable"
            :animation="dragAnimation"
            :move="handleDragMove"
            ghost-class="opacity-40"
            drag-class="cursor-grabbing!"
            class="option-list"
            @update:model-value="tabStore.reorderTabs"
          >
            <DropdownMenuItem
              v-for="tab in listedTabs"
              :key="tab.path"
              :data-drag-zone="dragZoneOf(tab)"
              class="group/dd justify-between gap-tight py-tight"
              :class="[
                isActiveTab(tab.path) ? 'option-row-selected' : '',
                draggable ? 'cursor-grab' : 'cursor-pointer',
              ]"
              @click="handleTabClick(tab.path)"
              @mousedown.middle.prevent
              @auxclick.middle.prevent.stop="handleMiddleClose(tab.path)"
            >
              <div class="row min-w-0 gap-tight">
                <Pin v-if="tab.pinned" class="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <component :is="getIcon(tab.icon)" v-else-if="tab.icon" class="size-4 shrink-0 opacity-60" aria-hidden="true" />
                <span class="truncate text-xs" :title="displayLabel(tab.title)">{{ displayLabel(tab.title) }}</span>
              </div>
              <span
                v-if="!tab.pinned"
                class="row-center size-4.5 shrink-0 cursor-pointer rounded-sm opacity-0 transition-opacity group-hover/dd:opacity-50 hover:bg-foreground/10 hover:opacity-100!"
                @click.stop="handleCloseCurrent(tab.path)"
              >
                <X class="size-3.5" aria-hidden="true" />
              </span>
            </DropdownMenuItem>
          </VueDraggable>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  </div>
</template>
