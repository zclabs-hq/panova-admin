<script setup lang="ts">
import type { CloseRange, MultiTabEntry } from '@panova/framework/stores/multi-tab'
import { ArrowLeftToLine, ArrowRightToLine, Layers, Pin, PinOff, RefreshCw, Trash, X } from '@lucide/vue'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { useAuthStore } from '@panova/framework/stores/auth'
import { useMultiTabStore } from '@panova/framework/stores/multi-tab'
import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
} from '@panova/ui/components/ui/context-menu'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 标签的右键菜单：刷新、固定，以及按范围批量关闭
defineOptions({ name: 'MultiTabContextMenu' })

const props = defineProps<{
  /** 右键点击的标签 */
  tab: MultiTabEntry
}>()

const emit = defineEmits<{
  /** 关闭这个标签；要先取消进行中的跳转，和标签上的关闭按钮共用同一段处理 */
  close: []
}>()

const { t } = useI18n()

/** 批量关闭前确认，关闭后跳转到保留的页面 */
const { confirmTabsClose, navigateTo, route } = useNavigation()

/** 已打开、固定的标签和批量关闭的范围 */
const tabStore = useMultiTabStore()

/** 不同身份命名空间各有自己的首页标签 */
const authStore = useAuthStore()

/** 关闭全部后回到当前命名空间首页 */
const homeTabPath = computed(() =>
  authStore.activeNamespace?.defaultPath
  ?? route.path,
)

/** 有固定标签时才能取消全部固定 */
const hasPinned = computed(() => tabStore.tabs.some(tab => tab.pinned))

/** 有普通标签时才能关闭全部 */
const hasClosable = computed(() => tabStore.tabs.some(tab => !tab.pinned))

/**
 * 判断指定方向是否还有可关闭的普通标签页
 *
 * @param range 关闭左侧、右侧或其他标签的范围
 */
function hasClosableIn(range: CloseRange): boolean {
  return tabStore.findRangeClosePaths(props.tab.path, range).length > 0
}

/**
 * 按选择的范围批量关闭标签页，并切到右键的标签；有页签取消确认时整批都不关闭
 *
 * @param range 要关闭的标签页范围
 */
async function handleCloseRange(range: CloseRange) {
  if (!(await confirmTabsClose(tabStore.findRangeClosePaths(props.tab.path, range))))
    return

  tabStore.closeTabsByRange(props.tab.path, range)
  navigateTo(props.tab.path)
}

/** 关闭所有可关闭标签页，并跳转到最终保留的页面；有页签取消确认时整批都不关闭 */
async function handleCloseAll() {
  if (!(await confirmTabsClose(tabStore.findAllClosePaths(homeTabPath.value))))
    return

  const to = tabStore.closeAllTabs(homeTabPath.value)

  navigateTo(to ?? homeTabPath.value)
}

/** 刷新标签页对应的缓存页面；刷新会重建页面，先按关闭前确认询问 */
async function handleRefresh() {
  if (!(await confirmTabsClose([props.tab.path])))
    return

  void tabStore.refreshTab(props.tab.path)
}
</script>

<template>
  <ContextMenuContent class="w-40">
    <ContextMenuItem @click="handleRefresh">
      <RefreshCw class="size-3.5 shrink-0" />
      {{ t('common.refresh') }}
    </ContextMenuItem>
    <ContextMenuSeparator class="my-1.5" />
    <ContextMenuItem @click="tabStore.togglePin(props.tab.path)">
      <component :is="props.tab.pinned ? PinOff : Pin" class="size-3.5 shrink-0" />
      {{ props.tab.pinned ? t('multiTab.unpin') : t('multiTab.pin') }}
    </ContextMenuItem>
    <ContextMenuItem :disabled="!hasPinned" @click="tabStore.unpinAllTabs()">
      <PinOff class="size-3.5 shrink-0" />
      {{ t('multiTab.unpinAll') }}
    </ContextMenuItem>
    <ContextMenuSeparator class="my-1.5" />
    <ContextMenuItem :disabled="props.tab.pinned" @click="emit('close')">
      <X class="size-3.5 shrink-0" />
      {{ t('multiTab.closeCurrent') }}
    </ContextMenuItem>
    <ContextMenuItem :disabled="!hasClosable" @click="handleCloseAll">
      <Trash class="size-3.5 shrink-0" />
      {{ t('multiTab.closeAll') }}
    </ContextMenuItem>
    <ContextMenuSeparator class="my-1.5" />
    <ContextMenuItem :disabled="!hasClosableIn('other')" @click="handleCloseRange('other')">
      <Layers class="size-3.5 shrink-0" />
      {{ t('multiTab.closeOthers') }}
    </ContextMenuItem>
    <ContextMenuItem :disabled="!hasClosableIn('left')" @click="handleCloseRange('left')">
      <ArrowLeftToLine class="size-3.5 shrink-0" />
      {{ t('multiTab.closeLeft') }}
    </ContextMenuItem>
    <ContextMenuItem :disabled="!hasClosableIn('right')" @click="handleCloseRange('right')">
      <ArrowRightToLine class="size-3.5 shrink-0" />
      {{ t('multiTab.closeRight') }}
    </ContextMenuItem>
  </ContextMenuContent>
</template>
