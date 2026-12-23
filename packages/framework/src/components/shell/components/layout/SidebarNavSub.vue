<script setup lang="ts">
import { ChevronRight, ExternalLink } from '@lucide/vue'
import { useMenuLabel } from '@panova/framework/composables/useMenuLabel'
import {
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from '@panova/ui/components/ui/sidebar'
import { useMenuAccordion } from '../../composables/useMenuAccordion'
import { useNavMenu } from '../../composables/useNavMenu'
import { COLLAPSE_TRANSITION } from '../../utils/collapse-transition'
import { isMenuPathActive } from '../../utils/menu-path'

// 侧栏子菜单：递归渲染下级菜单，自动展开当前页面所在的分支
defineOptions({ name: 'SidebarNavSub' })

const props = defineProps<{
  /** 当前层需要递归渲染的菜单节点 */
  items: App.MenuEntry[]
}>()

/** 菜单标题有翻译键时使用当前语言 */
const { displayLabel } = useMenuLabel()

/** 当前页面路径与打开菜单项的动作 */
const { currentPath, openExternal, openPage, preloadPage } = useNavMenu()

/** 这一层同一时间只展开一个目录，当前页面所在的目录自动展开 */
const { openKey, toggle } = useMenuAccordion(() => props.items)
</script>

<template>
  <SidebarMenuSub>
    <SidebarMenuSubItem v-for="child in props.items" :key="child.key">
      <!-- 存在下级菜单：点击标题展开或收起，并递归渲染子级 -->
      <template v-if="child.children?.length">
        <SidebarMenuSubButton
          as="button" type="button"
          class="sidebar-nav-row"
          :aria-expanded="openKey === child.key"
          :data-state="openKey === child.key ? 'open' : 'closed'"
          @click="toggle(child.key)"
        >
          <component :is="child.icon" v-if="child.icon" aria-hidden="true" />
          <span>{{ displayLabel(child.label) }}</span>
          <ChevronRight
            class="ml-auto transition-transform motion-reduce:transition-none"
            :class="{ 'rotate-90': openKey === child.key }"
            aria-hidden="true"
          />
        </SidebarMenuSubButton>
        <Transition name="collapse" v-bind="COLLAPSE_TRANSITION">
          <SidebarNavSub v-if="openKey === child.key" :items="child.children" />
        </Transition>
      </template>
      <SidebarMenuSubButton
        v-else-if="child.linkUrl" as="button"
        type="button"
        class="sidebar-nav-row"
        @click="openExternal(child.linkUrl)"
      >
        <component :is="child.icon" v-if="child.icon" aria-hidden="true" />
        <span>{{ displayLabel(child.label) }}</span>
        <ExternalLink class="ml-auto size-3.5 text-muted-foreground" aria-hidden="true" />
      </SidebarMenuSubButton>
      <SidebarMenuSubButton
        v-else-if="child.path" as="button"
        type="button"
        :data-active="isMenuPathActive(child.path, currentPath)"
        :aria-current="isMenuPathActive(child.path, currentPath) ? 'page' : undefined"
        class="sidebar-nav-row"
        @pointerenter="preloadPage(child.path!)"
        @click="openPage(child.path!)"
      >
        <component :is="child.icon" v-if="child.icon" aria-hidden="true" />
        <span>{{ displayLabel(child.label) }}</span>
      </SidebarMenuSubButton>
    </SidebarMenuSubItem>
  </SidebarMenuSub>
</template>
