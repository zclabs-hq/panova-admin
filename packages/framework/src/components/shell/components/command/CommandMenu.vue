<script setup lang="ts">
import type { Component } from 'vue'
import { LayoutGrid, SearchX } from '@lucide/vue'
import { useMenuLabel } from '@panova/framework/composables/useMenuLabel'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { useAppStore } from '@panova/framework/stores/app'
import { useMenuStore } from '@panova/framework/stores/menu'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@panova/ui/components/ui-ext/dialog'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@panova/ui/components/ui/command'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { flattenTree } from '@panova/utils/tree'
import { groupBy } from 'es-toolkit'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 全局命令菜单：⌘K 唤起，搜索菜单并跳转
defineOptions({ name: 'CommandMenu' })

const { t, te, locale } = useI18n()

/** 菜单标题有翻译键时使用当前语言 */
const { displayLabel } = useMenuLabel()

const { navigateTo } = useNavigation()

/** 命令菜单的打开状态由应用设置维护 */
const appStore = useAppStore()

/** 搜索候选项来自当前可访问菜单树 */
const menuStore = useMenuStore()

/** 弹窗开关与全局命令菜单状态双向同步 */
const open = computed({
  get: () => appStore.commandMenuOpen,
  set: val => appStore.setCommandMenuOpen(val),
})

/** 命令菜单里可搜索的一个页面 */
interface SearchableMenuEntry {
  /** 菜单标题，可能是翻译键 */
  label: string
  /** 菜单名称旁显示的搜索别名 */
  aliases: string[]
  /** 页面路径，选中后跳转到这里 */
  path: string
  /** 菜单图标 */
  icon?: Component
  /** 所属分组的标题：上级菜单的标题，一级页面归入「导航」 */
  group: string
}

/**
 * 按菜单的翻译键读取当前语言的别名，多个别名以逗号分隔
 * @param label 菜单标题或翻译键
 * @returns 在命令菜单中显示并参与匹配的别名
 */
function getMenuAliases(label: string): string[] {
  const key = `menuSearchAliases.${label}`

  return te(key)
    ? t(key).split(',').map(alias => alias.trim()).filter(Boolean)
    : []
}

/**
 * 将菜单树展平为命令菜单可搜索的页面项，并保留所属分组
 * @param items 当前用户可访问的菜单树
 */
function flattenMenuItems(items: App.MenuEntry[]): SearchableMenuEntry[] {
  return flattenTree<App.MenuEntry, SearchableMenuEntry>(
    items,
    (item, { parent }) => item.path
      ? {
          label: item.label,
          aliases: getMenuAliases(item.label),
          path: item.path,
          icon: item.icon,
          group: parent?.label ?? 'nav.navigation',
        }
      : null,
  )
}

/** 最近访问的页面从下方目录中移除，同一页面只显示一次 */
const menuItems = computed(() => {
  const flat = flattenMenuItems(menuStore.menuTree)

  const byPath = new Map(flat.map(item => [item.path, item]))

  const recent: SearchableMenuEntry[] = []

  for (const path of menuStore.recentPaths) {
    const item = byPath.get(path)

    if (item) {
      recent.push(item)
      byPath.delete(path)
    }
  }

  const groups = Object.entries(groupBy([
    ...byPath.values(),
  ], item => item.group))

  return { recent, groups }
})

/**
 * 导航到命令菜单选中的页面并关闭菜单
 * @param path 选中菜单项的应用路由路径
 */
function handleSelect(path: string) {
  navigateTo(path)
  appStore.closeCommandMenu()
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="dialog-close-trigger dialog-close-toolbar col gap-0 overflow-hidden p-0 sm:max-w-xl">
      <DialogHeader class="sr-only">
        <DialogTitle>{{ t('common.commandPlaceholder') }}</DialogTitle>
        <DialogDescription>{{ t('common.commandDescription') }}</DialogDescription>
      </DialogHeader>
      <!-- 鼠标悬停与键盘上下共用同一个高亮项 -->
      <Command :key="locale" highlight-on-hover>
        <CommandInput :aria-label="t('common.commandPlaceholder')" :placeholder="t('common.commandPlaceholder')" />
        <!-- 固定结果区高度，输入时搜索框不随结果数量上下移动 -->
        <CommandList class="h-[min(60vh,28rem)]! overscroll-contain p-1">
          <CommandEmpty class="col min-h-[min(50vh,22rem)] items-center justify-center gap-tight">
            <SearchX class="size-6 text-muted-foreground" aria-hidden="true" />
            <span class="font-medium">{{ t('common.commandEmpty') }}</span>
            <span class="text-caption-muted">{{ t('common.commandEmptyHint') }}</span>
          </CommandEmpty>
          <CommandGroup v-if="menuItems.recent.length" :heading="t('common.recentlyVisited')">
            <div class="flex flex-wrap gap-tight px-tight pb-tight">
              <CommandItem
                v-for="item in menuItems.recent"
                :key="item.path"
                :value="item.path"
                class="group h-control max-w-full cursor-pointer gap-1.5 rounded-md border bg-background px-tight py-0"
                @select="handleSelect(item.path)"
              >
                <component
                  :is="item.icon ?? LayoutGrid"
                  class="size-4 text-muted-foreground group-data-[highlighted]:text-accent-foreground"
                  aria-hidden="true"
                />
                <span class="truncate" :title="displayLabel(item.label)">{{ displayLabel(item.label) }}</span>
                <!-- Command 按文本内容匹配，隐藏的别名和路径仍可搜索 -->
                <span hidden aria-hidden="true">{{ item.aliases.join(' ') }} {{ item.path }}</span>
              </CommandItem>
            </div>
          </CommandGroup>
          <CommandGroup
            v-for="[group, items] in menuItems.groups"
            :key="group"
            :heading="displayLabel(group)"
            class="option-list"
          >
            <CommandItem
              v-for="item in items"
              :key="item.path"
              :value="item.path"
              class="group option-row h-control-spacious cursor-pointer py-0!"
              @select="handleSelect(item.path)"
            >
              <component
                :is="item.icon ?? LayoutGrid"
                class="size-4 text-muted-foreground group-data-[highlighted]:text-accent-foreground"
                aria-hidden="true"
              />
              <span class="truncate">{{ displayLabel(item.label) }}</span>
              <span
                v-for="alias in item.aliases"
                :key="alias"
                :class="[BADGE_BASE_CLASS, TONE_CLASS.muted]"
                class="shrink-0"
              >
                {{ alias }}
              </span>
              <!-- 窄屏优先显示菜单名，路径仍参与搜索 -->
              <span class="ml-auto hidden max-w-1/2 truncate text-caption-muted sm:block" :title="item.path" aria-hidden="true">
                {{ item.path }}
              </span>
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>
      <div class="hidden shrink-0 gap-base border-t px-base py-tight text-caption-muted sm:row" aria-hidden="true">
        <span class="row gap-1">
          <kbd class="keycap-muted">↑</kbd>
          <kbd class="keycap-muted">↓</kbd>
          {{ t('common.commandNavigate') }}
        </span>
        <span class="row gap-1">
          <kbd class="keycap-muted">Enter</kbd>
          {{ t('common.commandOpen') }}
        </span>
        <span class="ml-auto row gap-1">
          <kbd class="keycap-muted">Esc</kbd>
          {{ t('common.close') }}
        </span>
      </div>
    </DialogContent>
  </Dialog>
</template>
