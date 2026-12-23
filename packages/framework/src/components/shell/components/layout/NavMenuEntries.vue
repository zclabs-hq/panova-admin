<script setup lang="ts">
import { ExternalLink } from '@lucide/vue'
import { useMenuLabel } from '@panova/framework/composables/useMenuLabel'
import {
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from '@panova/ui/components/ui/dropdown-menu'
import { useNavMenu } from '../../composables/useNavMenu'
import { containsPath, isMenuPathActive } from '../../utils/menu-path'

// 下拉菜单里的菜单项：页面直接跳转，外链新窗口打开，目录用子菜单级联展开；顶栏横排的目录和「更多」、收起侧栏的悬浮菜单、面包屑共用
defineOptions({ name: 'NavMenuEntries' })

const props = defineProps<{
  /** 要渲染的菜单项，隐藏项已在菜单树里去掉 */
  items: App.MenuEntry[]
}>()

/** 菜单标题有翻译键时使用当前语言 */
const { displayLabel } = useMenuLabel()

/** 当前页面路径与打开菜单项的动作 */
const { currentPath, openExternal, openPage, preloadPage } = useNavMenu()
</script>

<template>
  <template v-for="item in props.items" :key="item.key">
    <!-- 目录：子菜单级联展开，当前页面在里面时标题用选中色 -->
    <DropdownMenuSub v-if="item.children?.length">
      <DropdownMenuSubTrigger
        :data-active="containsPath(item, currentPath)"
        class="data-[active=true]:text-selection-foreground"
      >
        <component :is="item.icon" v-if="item.icon" aria-hidden="true" />
        <span>{{ displayLabel(item.label) }}</span>
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent class="option-list">
        <NavMenuEntries :items="item.children" />
      </DropdownMenuSubContent>
    </DropdownMenuSub>
    <DropdownMenuItem
      v-else-if="item.linkUrl"
      class="cursor-pointer"
      @click="openExternal(item.linkUrl)"
    >
      <component :is="item.icon" v-if="item.icon" aria-hidden="true" />
      <span>{{ displayLabel(item.label) }}</span>
      <ExternalLink class="ml-auto size-3.5 text-muted-foreground" aria-hidden="true" />
    </DropdownMenuItem>
    <DropdownMenuItem
      v-else-if="item.path"
      class="cursor-pointer data-[active=true]:bg-selection data-[active=true]:text-selection-foreground"
      :data-active="isMenuPathActive(item.path, currentPath)"
      :aria-current="isMenuPathActive(item.path, currentPath) ? 'page' : undefined"
      @pointerenter="preloadPage(item.path!)"
      @click="openPage(item.path!)"
    >
      <component :is="item.icon" v-if="item.icon" aria-hidden="true" />
      <span>{{ displayLabel(item.label) }}</span>
    </DropdownMenuItem>
  </template>
</template>
