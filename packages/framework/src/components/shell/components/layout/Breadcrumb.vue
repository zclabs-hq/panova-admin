<script setup lang="ts">
import { useMenuLabel } from '@panova/framework/composables/useMenuLabel'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { useMenuStore } from '@panova/framework/stores/menu'
import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@panova/ui/components/ui/breadcrumb'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@panova/ui/components/ui/dropdown-menu'
import { cn } from '@panova/ui/lib/cn'
import { useViewport } from '@panova/utils/composables/useViewport'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { isMenuPathActive } from '../../utils/menu-path'
import NavMenuEntries from './NavMenuEntries.vue'

// 面包屑导航：按当前路由逐级展示，支持同级菜单下拉切换；窄屏或紧凑模式下将中间层级收进省略号下拉
defineOptions({ name: 'Breadcrumb' })

const props = withDefaults(defineProps<{
  /** 紧凑形式，和窄屏相同；顶栏里有横排菜单时打开，给菜单让出宽度 */
  compact?: boolean
}>(), {
  compact: false,
})

const { t } = useI18n()

/** 菜单标题有翻译键时使用当前语言 */
const { displayLabel } = useMenuLabel()

const { route } = useNavigation()

/** 菜单树用于查找同级跳转项 */
const menuStore = useMenuStore()

/** 移动端不为横排菜单预留标题宽度；lg 以下提前收起上级路径，避免面包屑与工具区挤在一起 */
const { isMobile, isCompact } = useViewport()

/** 当前按紧凑形式显示 */
const compactView = computed(() => isCompact.value || props.compact)

/** 顶栏紧凑形式下当前页占固定宽度（约 5 个汉字），页面标题长短不一时后面的横排菜单不来回跳；移动端后面没有菜单，仍按内容撑开 */
const fixedPageWidth = computed(() => props.compact && !isMobile.value)

/** 面包屑的一级 */
interface BreadcrumbEntry {
  /** 路由标题，可能是翻译键 */
  label: string
  /** 路由路径，中间层级点击后跳转到这里 */
  path: string
  /** 是当前页，显示成不可点击的文字 */
  isLast: boolean
  /** 这一级所在菜单层的同级菜单，有多个时显示成下拉切换；当前页为空 */
  dropdownItems: App.MenuEntry[]
}

/**
 * 找出当前页面所在菜单及其同级菜单
 *
 * @param routePath 当前页面路径
 * @param items 要查找的菜单树
 * @returns 当前页面所在层级的菜单；找不到时返回 undefined
 */
function findSiblingMenuItems(routePath: string, items: App.MenuEntry[]): App.MenuEntry[] | undefined {
  for (const item of items) {
    if (!item.children?.length)
      continue

    const matched = item.children.some(child => child.path
      ? isMenuPathActive(routePath, child.path)
      : false)

    if (matched)
      return item.children

    const nested = findSiblingMenuItems(routePath, item.children)

    if (nested)
      return nested
  }
}

/** 按路由匹配结果构建层级，末级只显示当前页 */
const breadcrumbs = computed<BreadcrumbEntry[]>(() => {
  // 没有标题的中间路由不显示在面包屑中
  const matched = route.matched.filter(r => r.meta?.title)

  if (matched.length === 0) {
    return [
      {
        label: String(route.meta?.title ?? route.name ?? 'common.page'),
        path: route.path,
        isLast: true,
        dropdownItems: [],
      },
    ]
  }
  return matched.map((r, idx) => {
    const isLast = idx === matched.length - 1

    return {
      label: String(r.meta.title),
      path: r.path,
      isLast,
      dropdownItems: isLast
        ? []
        : findSiblingMenuItems(r.path, menuStore.menuTree) ?? [],
    }
  })
})

/** 紧凑形式收进省略号下拉的上级层级，与完整面包屑的中间层级一致 */
const ancestors = computed(() => breadcrumbs.value.filter(item => !item.isLast))
</script>

<template>
  <Breadcrumb class="min-w-0">
    <BreadcrumbList class="flex-nowrap">
      <!-- 紧凑形式：完整面包屑的中间层级收进省略号下拉，规则相同：有多个同级菜单的层级展开成子菜单切换，其余为链接 -->
      <template v-if="compactView && ancestors.length">
        <BreadcrumbItem class="shrink-0">
          <DropdownMenu :modal="false">
            <DropdownMenuTrigger
              class="row cursor-pointer rounded-md focus-ring transition-colors hover:text-foreground"
              :aria-label="t('shell.breadcrumb.more')"
            >
              <BreadcrumbEllipsis class="size-control-tight" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" class="min-w-40">
              <template v-for="item in ancestors" :key="item.path">
                <DropdownMenuSub v-if="item.dropdownItems.length > 1">
                  <DropdownMenuSubTrigger class="cursor-pointer">
                    {{ displayLabel(item.label) }}
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent>
                    <NavMenuEntries :items="item.dropdownItems" />
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuItem v-else as-child class="cursor-pointer">
                  <RouterLink :to="item.path" class="row w-full">
                    {{ displayLabel(item.label) }}
                  </RouterLink>
                </DropdownMenuItem>
              </template>
            </DropdownMenuContent>
          </DropdownMenu>
        </BreadcrumbItem>
        <BreadcrumbSeparator class="shrink-0" />
      </template>
      <!-- 紧凑形式只留当前页，中间层级和分隔符由上面的省略号下拉代替 -->
      <template v-for="item in breadcrumbs" :key="item.path">
        <BreadcrumbItem v-if="!compactView || item.isLast" class="max-w-full min-w-0">
          <!-- 中间层且有多个同级菜单：显示成可切换的下拉 -->
          <DropdownMenu
            v-if="!item.isLast && item.dropdownItems.length > 1"
            :modal="false"
          >
            <DropdownMenuTrigger
              class="row max-w-full min-w-0 cursor-pointer gap-tight rounded-sm focus-ring transition-colors hover:text-foreground"
            >
              <span class="truncate" :title="displayLabel(item.label)">{{ displayLabel(item.label) }}</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <NavMenuEntries :items="item.dropdownItems" />
            </DropdownMenuContent>
          </DropdownMenu>
          <!-- 最后一级：当前页，使用不可点击的纯文本 -->
          <BreadcrumbPage v-else-if="item.isLast" :class="cn('max-w-full truncate', fixedPageWidth && 'w-18 shrink-0')" :title="displayLabel(item.label)">
            {{ displayLabel(item.label) }}
          </BreadcrumbPage>
          <!-- 其余层级：普通可跳转链接 -->
          <BreadcrumbLink v-else :as="RouterLink" :to="item.path" class="max-w-full truncate" :title="displayLabel(item.label)">
            {{ displayLabel(item.label) }}
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator v-if="!compactView && !item.isLast" class="shrink-0" />
      </template>
    </BreadcrumbList>
  </Breadcrumb>
</template>
