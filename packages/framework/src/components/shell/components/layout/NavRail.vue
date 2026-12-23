<script setup lang="ts">
import { useMenuLabel } from '@panova/framework/composables/useMenuLabel'
import { PlainButton } from '@panova/ui/components/ui-ext/plain-button'
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader } from '@panova/ui/components/ui/sidebar'
import { Tooltip, TooltipContent, TooltipTrigger } from '@panova/ui/components/ui/tooltip'
import { cn } from '@panova/ui/lib/cn'
import { useResizeObserver } from '@vueuse/core'
import { nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useNavMenu } from '../../composables/useNavMenu'
import SidebarCollapseButton from './SidebarCollapseButton.vue'
import SidebarLogo from './SidebarLogo.vue'

// 图标栏：展示图标与最多两行名称，点目录打开首个可访问页面；外层侧栏收起时仍保持展开，因此不使用会随折叠变形的 SidebarMenuButton
defineOptions({ name: 'NavRail' })

const props = withDefaults(defineProps<{
  /** 图标栏里的菜单项，按分组顺序连续排列，不显示分组标题 */
  items: App.MenuEntry[]
  /** 当前页面所在的那一项，用导航选中色标出 */
  activeKey?: string
  /** 顶部显示 Logo 图形；顶部双栏的 Logo 在顶栏里，不再重复 */
  logo?: boolean
  /** 右侧紧接第二栏时画一条分隔线 */
  divided?: boolean
  /** 底部显示折叠按钮，收起或展开右侧的第二栏；顶部双栏用 */
  collapseButton?: boolean
}>(), {
  logo: false,
  divided: false,
  collapseButton: false,
})

const { t } = useI18n()

/** 菜单标题有翻译键时使用当前语言 */
const { displayLabel } = useMenuLabel()

/** 打开菜单项与预加载页面代码 */
const { openMenuEntry, preloadMenuEntry } = useNavMenu()

/** 菜单列表容器，宽度或字号变化后重新判断名称是否截断 */
const listRef = useTemplateRef<HTMLElement>('list')

/** 每一项名称所在的元素，按菜单 key 记录 */
const labelElements = new Map<string, HTMLElement>()

/** 名称超过两行被截断的菜单项，只有这些挂 Tooltip */
const truncatedKeys = ref(new Set<string>())

/**
 * 登记或移除某一项名称的元素
 *
 * @param key 菜单 key
 * @param el 名称元素，卸载时为 null
 */
function setLabelElement(key: string, el: unknown) {
  if (el instanceof HTMLElement)
    labelElements.set(key, el)
  else
    labelElements.delete(key)
}

/** 按实际渲染结果找出被截断的名称；`line-clamp` 截断后内容高度会大于可见高度 */
function measureTruncation() {
  const truncated = new Set<string>()

  for (const [key, el] of labelElements) {
    if (el.scrollHeight > el.clientHeight)
      truncated.add(key)
  }
  truncatedKeys.value = truncated
}

onMounted(measureTruncation)

// 菜单或语言变化后名称长度会变，等渲染完再量
watch(() => props.items.map(item => displayLabel(item.label)), () => {
  void nextTick(measureTruncation)
})

useResizeObserver(listRef, measureTruncation)
</script>

<template>
  <!-- 图标栏：自身不折叠，宽度取 `--sidebar-width-icon`；底色用 background，深色导航下比第二栏的 sidebar 深一档 -->
  <Sidebar collapsible="none" :class="cn('w-(--sidebar-width-icon) shrink-0 bg-background', props.divided && 'border-r border-sidebar-border')">
    <SidebarHeader v-if="props.logo" class="items-center">
      <SidebarLogo collapsed class="h-control-spacious" />
    </SidebarHeader>
    <SidebarContent>
      <nav ref="list" :aria-label="t('nav.menu')" class="col gap-1 p-tight">
        <Tooltip v-for="item in props.items" :key="item.key" :disabled="!truncatedKeys.has(item.key)">
          <TooltipTrigger as-child>
            <PlainButton
              class="col w-full cursor-pointer items-center gap-1 rounded-md py-tight text-xs transition-colors"
              :class="item.key === props.activeKey
                ? 'option-row-selected'
                : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'"
              :aria-current="item.key === props.activeKey ? 'true' : undefined"
              @pointerenter="preloadMenuEntry(item)"
              @click="openMenuEntry(item)"
            >
              <component :is="item.icon" v-if="item.icon" class="size-5 shrink-0" aria-hidden="true" />
              <span
                :ref="el => setLabelElement(item.key, el)"
                class="line-clamp-2 w-full text-center leading-tight break-words"
              >
                {{ displayLabel(item.label) }}
              </span>
            </PlainButton>
          </TooltipTrigger>
          <TooltipContent side="right">
            {{ displayLabel(item.label) }}
          </TooltipContent>
        </Tooltip>
      </nav>
    </SidebarContent>
    <SidebarFooter v-if="props.collapseButton" class="items-center">
      <SidebarCollapseButton tooltip-side="right" />
    </SidebarFooter>
  </Sidebar>
</template>
