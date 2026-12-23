<script setup lang="ts">
import type { HeaderNavConfig } from '../../utils/shell-structure'
import { ChevronDown } from '@lucide/vue'
import { useMenuLabel } from '@panova/framework/composables/useMenuLabel'
import { TOUR_ANCHOR } from '@panova/framework/constants/tour'
import { HoverDropdownMenu } from '@panova/ui/components/ui-ext/hover-dropdown-menu'
import { PlainButton } from '@panova/ui/components/ui-ext/plain-button'
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from '@panova/ui/components/ui/navigation-menu'
import { cn } from '@panova/ui/lib/cn'
import { useResizeObserver } from '@vueuse/core'
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useNavMenu } from '../../composables/useNavMenu'
import NavMegaPanel from './NavMegaPanel.vue'
import NavMenuEntries from './NavMenuEntries.vue'

// 顶栏横排菜单，按模式展开目录，空间不足时收进「更多」
defineOptions({ name: 'HeaderNav' })

/** 菜单项、图标、展开方式和选中项的说明见 `HeaderNavConfig` */
const props = defineProps<HeaderNavConfig & {
  /** 顶栏深色时传入的深色主题类名；下拉菜单传送到 `body` 后不能继承顶栏样式，需要单独应用，下拉面板留在顶栏内，无需传入 */
  darkScope?: string
}>()

const { t } = useI18n()

/** 菜单标题有翻译键时使用当前语言 */
const { displayLabel } = useMenuLabel()

/** 打开和预加载菜单项的动作 */
const { openMenuEntry, preloadMenuEntry } = useNavMenu()

/** 可见区域，宽度变化时重新计算放得下几项 */
const containerRef = useTemplateRef<HTMLElement>('container')

/** 隐藏的测量行，按完整列表渲染，用来取每一项和「更多」按钮的宽度 */
const measureRef = useTemplateRef<HTMLElement>('measure')

/** 放得下的项数，其余收进「更多」 */
const visibleCount = ref(props.items.length)

/** 直接显示在横排里的项 */
const visibleItems = computed(() => props.items.slice(0, visibleCount.value))

/** 收进「更多」的项 */
const overflowItems = computed(() => props.items.slice(visibleCount.value))

/** 当前页面所在的项被收进了「更多」，「更多」按钮按选中显示 */
const overflowActive = computed(() => overflowItems.value.some(item => item.key === props.activeKey))

/** 所有项共用的外观；测量行和可见行必须一致，量出来的宽度才准；底色透明，盖掉下拉面板触发器自带的 `bg-background` 和 `py-2`，深色顶栏下不多出一块更深的底 */
const ITEM_CLASS = 'row h-control shrink-0 cursor-pointer gap-tight rounded-md bg-transparent px-tight py-0 text-sm whitespace-nowrap transition-colors focus-ring'

/**
 * 选中与未选中的外观：选中时锁定悬停、聚焦与展开态配色，避免退回中性灰
 *
 * @param active 当前页面是否在这一项下面
 * @returns 选中或未选中的类名
 */
function toneClass(active: boolean): string {
  return active
    ? 'bg-selection font-medium text-selection-foreground hover:bg-selection hover:text-selection-foreground focus:bg-selection focus:text-selection-foreground data-[state=open]:bg-selection data-[state=open]:hover:bg-selection data-[state=open]:focus:bg-selection data-[state=open]:text-selection-foreground'
    : 'text-muted-foreground hover:bg-accent hover:text-foreground'
}

/**
 * 某一项的选中外观
 *
 * @param item 横排里的菜单项
 * @returns 选中或未选中的类名
 */
function itemTone(item: App.MenuEntry): string {
  return toneClass(item.key === props.activeKey)
}

/**
 * 按容器宽度和测量行里各项的宽度，算出放得下几项
 * 全部放得下就不显示「更多」；放不下时给「更多」按钮留出位置
 */
function measureVisibleCount() {
  const container = containerRef.value

  const measure = measureRef.value

  if (!container || !measure)
    return

  // 1. 读取测量行中各菜单项、「更多」按钮的宽度与列间距
  const nodes = [...measure.children].filter((node): node is HTMLElement => node instanceof HTMLElement)

  const widths = nodes.slice(0, -1).map(node => node.offsetWidth)

  const moreWidth = nodes.at(-1)?.offsetWidth ?? 0

  const gap = Number.parseFloat(getComputedStyle(measure).columnGap) || 0

  const available = container.clientWidth

  const total = widths.reduce((sum, width) => sum + width, 0) + gap * Math.max(widths.length - 1, 0)

  if (total <= available) {
    visibleCount.value = widths.length
    return
  }

  // 2. 放不下时先预留「更多」按钮宽度，再从头累加可容纳的菜单项数量
  let used = moreWidth
  let count = 0
  for (const width of widths) {
    if (used + gap + width > available)
      break
    used += gap + width
    count += 1
  }
  visibleCount.value = count
}

onMounted(measureVisibleCount)

// 菜单、语言、图标和箭头变化后各项宽度会变，等测量行渲染完再算；顶部模式之间切换时容器宽度不变，尺寸监听不会触发
watch(() => [
  props.expand,
  props.showIcon,
  ...props.items.map(item => displayLabel(item.label)),
], () => {
  void nextTick(measureVisibleCount)
})

useResizeObserver(containerRef, measureVisibleCount)
</script>

<template>
  <!-- 横排菜单：可见行之外有一行隐藏的测量行，宽度计算不受「更多」收起的影响；下拉面板不使用 Portal，容器不能裁剪溢出 -->
  <nav ref="container" :data-tour="TOUR_ANCHOR.TOP_MENU" :aria-label="t('nav.menu')" class="relative row min-w-0 flex-1 gap-1">
    <!-- 没有菜单时沿用侧栏的空菜单文案 -->
    <span v-if="!props.items.length" class="px-tight text-description-muted">{{ t('nav.emptyMenu') }}</span>

    <!-- 顶部下拉：一级目录点击或悬停打开下拉面板，面板随触发项切换 -->
    <NavigationMenu v-if="props.expand === 'panel' && visibleItems.length" class="max-w-none flex-none justify-start">
      <NavigationMenuList class="flex-none justify-start">
        <NavigationMenuItem v-for="item in visibleItems" :key="item.key">
          <template v-if="item.children?.length">
            <NavigationMenuTrigger :class="cn(ITEM_CLASS, 'font-normal', itemTone(item))">
              <component :is="item.icon" v-if="props.showIcon && item.icon" class="size-4 shrink-0" aria-hidden="true" />
              <span>{{ displayLabel(item.label) }}</span>
            </NavigationMenuTrigger>
            <!-- 面板内边距由 NavMegaPanel 控制，去掉组件默认内边距避免叠加 -->
            <NavigationMenuContent class="p-0">
              <NavMegaPanel :item="item" />
            </NavigationMenuContent>
          </template>
          <!-- 页面和外链：类名交给 NavigationMenuLink 合并，才能盖掉它自带的纵向排列和选中底色；选中时它会给按钮加上 aria-current -->
          <NavigationMenuLink
            v-else
            as-child
            :active="item.key === props.activeKey"
            :class="cn(ITEM_CLASS, 'flex-row py-0 data-active:bg-selection data-active:text-selection-foreground data-active:hover:bg-selection data-active:focus:bg-selection', itemTone(item))"
          >
            <PlainButton @pointerenter="preloadMenuEntry(item)" @click="openMenuEntry(item)">
              <component :is="item.icon" v-if="props.showIcon && item.icon" class="size-4 shrink-0" aria-hidden="true" />
              <span>{{ displayLabel(item.label) }}</span>
            </PlainButton>
          </NavigationMenuLink>
        </NavigationMenuItem>
      </NavigationMenuList>
    </NavigationMenu>

    <!-- 侧边横排、顶部单栏、顶部双栏：目录展开下拉菜单或只点击跳转 -->
    <template v-else-if="props.expand !== 'panel'">
      <template v-for="item in visibleItems" :key="item.key">
        <!-- 目录：悬停展开下级，点击打开第一个可访问的页面；悬停打开后的点击不能被面板拦下 -->
        <HoverDropdownMenu
          v-if="props.expand === 'dropdown' && item.children?.length"
          side="bottom"
          align="start"
          :class="props.darkScope"
          :hold-on-trigger-click="false"
        >
          <template #trigger>
            <PlainButton :class="cn(ITEM_CLASS, itemTone(item))" @click="openMenuEntry(item)">
              <component :is="item.icon" v-if="props.showIcon && item.icon" class="size-4 shrink-0" aria-hidden="true" />
              <span>{{ displayLabel(item.label) }}</span>
              <ChevronDown class="size-3.5 shrink-0 opacity-60" aria-hidden="true" />
            </PlainButton>
          </template>
          <NavMenuEntries :items="item.children" />
        </HoverDropdownMenu>
        <PlainButton
          v-else
          :class="cn(ITEM_CLASS, itemTone(item))"
          :aria-current="item.key === props.activeKey ? (item.children?.length ? 'true' : 'page') : undefined"
          @pointerenter="preloadMenuEntry(item)"
          @click="openMenuEntry(item)"
        >
          <component :is="item.icon" v-if="props.showIcon && item.icon" class="size-4 shrink-0" aria-hidden="true" />
          <span>{{ displayLabel(item.label) }}</span>
        </PlainButton>
      </template>
    </template>

    <!-- 更多：放不下的项按原顺序列出，目录级联展开，不开下拉面板 -->
    <HoverDropdownMenu v-if="overflowItems.length" side="bottom" align="end" :class="cn('option-list', props.darkScope)">
      <template #trigger>
        <PlainButton :class="cn(ITEM_CLASS, toneClass(overflowActive))">
          <span>{{ t('nav.more') }}</span>
          <ChevronDown class="size-3.5 shrink-0 opacity-60" aria-hidden="true" />
        </PlainButton>
      </template>
      <NavMenuEntries :items="overflowItems" />
    </HoverDropdownMenu>

    <!-- 测量行：和可见行同样的外观，不可见也不可交互；外层裁掉溢出，测量行再长也不撑开顶栏 -->
    <div aria-hidden="true" class="pointer-events-none invisible absolute inset-0 overflow-hidden">
      <div ref="measure" class="absolute top-0 left-0 row w-max gap-1">
        <span v-for="item in props.items" :key="item.key" :class="ITEM_CLASS">
          <component :is="item.icon" v-if="props.showIcon && item.icon" class="size-4 shrink-0" />
          <span>{{ displayLabel(item.label) }}</span>
          <ChevronDown v-if="props.expand === 'dropdown' && item.children?.length" class="size-3.5 shrink-0" />
          <ChevronDown v-else-if="props.expand === 'panel' && item.children?.length" class="ml-1 size-3 shrink-0" />
        </span>
        <span :class="ITEM_CLASS">
          <span>{{ t('nav.more') }}</span>
          <ChevronDown class="size-3.5 shrink-0" />
        </span>
      </div>
    </div>
  </nav>
</template>
