<script setup lang="ts">
import type { Component } from 'vue'
import { ExternalLink } from '@lucide/vue'
import { useMenuLabel } from '@panova/framework/composables/useMenuLabel'
import { PlainButton } from '@panova/ui/components/ui-ext/plain-button'
import { NavigationMenuLink } from '@panova/ui/components/ui/navigation-menu'
import { cn } from '@panova/ui/lib/cn'
import { computed } from 'vue'
import { useNavMenu } from '../../composables/useNavMenu'
import { containsPath } from '../../utils/menu-path'

// 顶部下拉的面板：按目录分列，第一列放一级直属的页面，每个二级目录各占一列；每行最多 4 列，超出视口高度时面板内滚动
defineOptions({ name: 'NavMegaPanel' })

const props = defineProps<{
  /** 顶栏里被展开的一级目录 */
  item: App.MenuEntry
}>()

/** 面板里的一列 */
interface PanelColumn {
  /** 列的唯一标识，取所属菜单的 key */
  key: string
  /** 列标题：第一列是一级的名称，其余是二级目录的名称 */
  label: string
  /** 列标题前的图标，只有二级目录列有 */
  icon?: Component
  /** 这一列列出的菜单项 */
  entries: App.MenuEntry[]
}

/** 每行列数对应的网格类名，最多 4 列 */
const GRID_COLUMNS: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
}

/** 菜单标题有翻译键时使用当前语言 */
const { displayLabel } = useMenuLabel()

/** 当前页面路径与打开菜单项的动作 */
const { currentPath, openMenuEntry, preloadMenuEntry } = useNavMenu()

/** 一级直属的页面和外链放第一列，二级目录各成一列；一级下面只有页面时只有一列 */
const columns = computed<PanelColumn[]>(() => {
  const children = props.item.children ?? []

  const direct = children.filter(child => !child.children?.length)

  const directoryColumns = children
    .filter(child => child.children?.length)
    .map(child => ({
      key: child.key,
      label: child.label,
      icon: child.icon,
      entries: child.children ?? [],
    }))

  return direct.length
    ? [
        { key: props.item.key, label: props.item.label, entries: direct },
        ...directoryColumns,
      ]
    : directoryColumns
})

/** 网格列数，超过 4 列换行 */
const gridClass = computed(() => GRID_COLUMNS[Math.min(Math.max(columns.value.length, 1), 4)])
</script>

<template>
  <!-- 面板最高到视口底部，超出时在面板内滚动 -->
  <div
    :class="cn('grid max-h-[calc(100svh-var(--header-height)-var(--spacing-loose))] w-max gap-tight overflow-y-auto p-tight', gridClass)"
  >
    <div v-for="column in columns" :key="column.key" class="col w-40 min-w-0">
      <p
        v-if="columns.length > 1 || column.key !== props.item.key"
        class="row h-control-tight gap-tight px-tight text-caption-muted font-semibold"
      >
        <component :is="column.icon" v-if="column.icon" class="size-3.5 shrink-0" aria-hidden="true" />
        <span class="truncate">{{ displayLabel(column.label) }}</span>
      </p>
      <div class="option-list">
        <!-- 页面直接跳转，外链新窗口打开；更深的目录点击打开它下面第一个页面 -->
        <!-- 类名交给 NavigationMenuLink 合并，才能盖掉它自带的纵向排列和选中底色；选中时它会给按钮加上 aria-current -->
        <NavigationMenuLink
          v-for="entry in column.entries"
          :key="entry.key"
          as-child
          :active="containsPath(entry, currentPath)"
          class="row h-control w-full cursor-pointer flex-row gap-tight rounded-md px-tight py-0 text-left text-sm data-active:bg-selection data-active:font-medium data-active:text-selection-foreground data-active:hover:bg-selection data-active:focus:bg-selection"
        >
          <PlainButton @pointerenter="preloadMenuEntry(entry)" @click="openMenuEntry(entry)">
            <component :is="entry.icon" v-if="entry.icon" class="size-3.5 shrink-0" aria-hidden="true" />
            <span class="min-w-0 flex-1 truncate" :title="displayLabel(entry.label)">{{ displayLabel(entry.label) }}</span>
            <ExternalLink v-if="entry.linkUrl" class="size-3.5 shrink-0" aria-hidden="true" />
          </PlainButton>
        </NavigationMenuLink>
      </div>
    </div>
  </div>
</template>
