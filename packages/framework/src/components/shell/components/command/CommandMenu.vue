<script setup lang="ts">
import type { Component } from 'vue'
import { useMenuLabel } from '@panova/framework/composables/useMenuLabel'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { useAppStore } from '@panova/framework/stores/app'
import { useMenuStore } from '@panova/framework/stores/menu'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@panova/ui/components/ui/command'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@panova/ui/components/ui/dialog'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { flattenTree } from '@panova/utils/tree'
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

/** 按父菜单标题整理可搜索页面项 */
const groupedItems = computed(() => {
  const flat = flattenMenuItems(menuStore.menuTree)

  // 分组按菜单树遍历顺序首次出现的标题建立
  const groups: Record<string, SearchableMenuEntry[]> = {}

  for (const item of flat) {
    ;(groups[item.group] ??= []).push(item)
  }
  return groups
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
    <DialogContent class="dialog-close-trigger dialog-close-toolbar col gap-0 overflow-hidden p-0 sm:max-w-2xl">
      <DialogHeader class="sr-only">
        <DialogTitle>{{ t('common.commandPlaceholder') }}</DialogTitle>
        <DialogDescription>{{ t('common.commandPlaceholder') }}</DialogDescription>
      </DialogHeader>
      <!-- 鼠标悬停与键盘上下共用同一个高亮项 -->
      <Command :key="locale" highlight-on-hover>
        <CommandInput :placeholder="t('common.commandPlaceholder')" />
        <!-- 结果按父级菜单分组，点击条目后跳转至对应页面 -->
        <CommandList class="h-[min(60vh,28rem)]!">
          <CommandEmpty>{{ t('common.noResults') }}</CommandEmpty>
          <template v-for="(items, group, idx) in groupedItems" :key="group">
            <CommandSeparator v-if="idx > 0" class="mx-0 h-0" />
            <CommandGroup :heading="displayLabel(String(group))" class="option-list">
              <CommandItem
                v-for="item in items"
                :key="item.path"
                :value="item.label"
                class="option-row h-control-spacious cursor-pointer py-0!"
                @select="handleSelect(item.path)"
              >
                <component :is="item.icon" v-if="item.icon" class="size-4 text-muted-foreground" aria-hidden="true" />
                <span>{{ displayLabel(item.label) }}</span>
                <span
                  v-for="alias in item.aliases"
                  :key="alias"
                  :class="[BADGE_BASE_CLASS, TONE_CLASS.muted]"
                  class="shrink-0 border border-border"
                >
                  {{ alias }}
                </span>
                <span class="ml-auto truncate text-caption-muted">{{ item.path }}</span>
              </CommandItem>
            </CommandGroup>
          </template>
        </CommandList>
      </Command>
    </DialogContent>
  </Dialog>
</template>
