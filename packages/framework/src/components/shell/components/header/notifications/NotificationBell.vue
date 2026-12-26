<script setup lang="ts">
import { Bell } from '@lucide/vue'
import { MessageUnreadCount } from '@panova/framework/components/message'
import { useNotificationCenter } from '@panova/framework/composables/business'
import { TOUR_ANCHOR } from '@panova/framework/constants/tour'
import { authRequestRevision } from '@panova/framework/service/auth-request-revision'
import { useMessageInboxStore } from '@panova/framework/stores/message-inbox'
import { FloatingArrow } from '@panova/ui/components/ui-ext/floating-arrow'
import { Button } from '@panova/ui/components/ui/button'
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
  PopoverTrigger,
} from '@panova/ui/components/ui/popover'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@panova/ui/components/ui/tabs'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@panova/ui/components/ui/tooltip'
import { cn } from '@panova/ui/lib/cn'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { computed, onBeforeUnmount, onMounted, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import NotificationFeed from './NotificationFeed.vue'

// 顶栏通知中心由铃铛触发器和弹层组成，弹层用 Tabs 切换消息、公告与插件注册的扩展页签；铃铛挂载期间保持站内实时提醒连接与扩展计数
defineOptions({ name: 'NotificationBell' })

/** 通知弹层页签栏按可见页签数量映射列数类名，确保 Tailwind 静态扫描到所有列数类名 */
const BELL_TAB_GRID_CLASS: Record<number, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5',
}

const { t } = useI18n()

/** 通知列表、未读数和已读操作 */
const {
  open,
  setOpen,
  tabs,
  activeKind,
  entriesByKind,
  loading,
  pluginTabs,
  visiblePluginTabs,
  activePluginTab,
  badgeTotal,
  handleEntrySelect,
  handleMarkAllRead,
  handleViewAll,
} = useNotificationCenter()

/** 未读数与站内实时提醒连接 */
const inboxStore = useMessageInboxStore()

/** 通知弹层页签网格列数类名 */
const tabGridClass = computed(() => BELL_TAB_GRID_CLASS[tabs.length + visiblePluginTabs.value.length] ?? 'grid-cols-2')

onMounted(() => inboxStore.start())

// 切换租户、代入或重新登录后按新身份重新连接
watch(authRequestRevision, () => inboxStore.start())

// 各插件扩展页签在当前身份可用时启动计数监听，切换身份后按新身份重置
for (const entry of pluginTabs) {
  watch([entry.controller.available, authRequestRevision], ([enabled]) => {
    if (enabled) {
      entry.controller.start()
      return
    }
    entry.controller.stop()
  }, { immediate: true })
}

onBeforeUnmount(() => {
  inboxStore.stop()
  for (const entry of pluginTabs) {
    entry.controller.stop()
  }
})
</script>

<template>
  <!-- 顶栏通知铃铛：角标显示未读数与扩展页签计数之和，点击后打开通知弹层 -->
  <Popover :open="open" @update:open="setOpen">
    <!-- 在 Tooltip 外设置独立锚点，避免嵌套的 Popper 上下文接管弹层定位 -->
    <PopoverAnchor as="span" class="inline-flex">
      <Tooltip>
        <TooltipTrigger as-child>
          <PopoverTrigger as-child>
            <Button
              :data-tour="TOUR_ANCHOR.MESSAGES"
              type="button"
              variant="ghost"
              size="icon"
              class="relative size-control"
              :aria-label="t('notification.title')"
            >
              <Bell class="size-4" aria-hidden="true" />
              <span
                v-if="badgeTotal > 0"
                class="absolute -top-0.5 -right-0.5 row-center h-4 min-w-4 rounded-full bg-primary px-1 text-xs font-medium text-primary-foreground"
              >
                {{ badgeTotal > 99 ? '99+' : badgeTotal }}
              </span>
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent side="bottom">
          {{ t('notification.title') }}
        </TooltipContent>
      </Tooltip>
    </PopoverAnchor>

    <!-- 箭头指向铃铛，和头像、导览菜单、任务弹层一致；箭头要露在面板外，裁剪放在内层 -->
    <PopoverContent align="end" :side-offset="0" :collision-padding="8" class="relative w-100 max-w-viewport-base overflow-visible p-0">
      <div class="overflow-hidden rounded-[inherit]">
        <!-- 弹层头部：标题、当前页签计数、全部已读 -->
        <div class="row-between border-b divider-soft p-tight">
          <div class="row min-h-control-tight gap-tight">
            <span class="text-title-compact">{{ t('notification.title') }}</span>
            <span
              v-if="activePluginTab && activePluginTab.tab.badgeLabelKey && activePluginTab.controller.count.value > 0"
              :class="[BADGE_BASE_CLASS, TONE_CLASS.primary]"
            >
              {{ t(activePluginTab.tab.badgeLabelKey, { count: activePluginTab.controller.count.value }) }}
            </span>
            <span
              v-else-if="!activePluginTab && inboxStore.unreadTotal > 0"
              :class="[BADGE_BASE_CLASS, TONE_CLASS.primary]"
            >
              {{ t('notification.unreadBadge', { count: inboxStore.unreadTotal }) }}
            </span>
          </div>
          <Button
            v-if="!activePluginTab"
            variant="ghost"
            size="sm"
            class="h-control-tight text-xs text-muted-foreground"
            :disabled="inboxStore.unreadTotal === 0"
            @click="handleMarkAllRead"
          >
            {{ t('notification.markAllRead') }}
          </Button>
        </div>

        <div v-if="inboxStore.connectionLimited" class="row-between gap-tight px-base pt-tight">
          <span role="status" class="text-caption-muted">{{ t('notification.connectionLimited') }}</span>
          <Button variant="link" size="sm" @click="inboxStore.retryConnection">
            {{ t('notification.reconnect') }}
          </Button>
        </div>
        <Tabs v-model="activeKind" class="w-full">
          <div class="p-tight">
            <TabsList :class="cn('grid tabs-list-compact w-full', tabGridClass)">
              <TabsTrigger
                v-for="tab in tabs"
                :key="tab.kind"
                :value="tab.kind"
                class="tabs-trigger-compact"
              >
                {{ t(tab.labelKey) }}
                <MessageUnreadCount :count="inboxStore.counts[tab.kind]" />
              </TabsTrigger>
              <TabsTrigger
                v-for="entry in visiblePluginTabs"
                :key="entry.tab.key"
                :value="entry.tab.key"
                class="tabs-trigger-compact"
              >
                {{ t(entry.tab.labelKey) }}
                <MessageUnreadCount
                  :count="entry.controller.count.value"
                  :label="entry.tab.badgeLabelKey ? t(entry.tab.badgeLabelKey, { count: entry.controller.count.value }) : undefined"
                />
              </TabsTrigger>
            </TabsList>
          </div>

          <!-- mt-0! 移除 ui/tabs 默认的顶部外边距，留白由列表面板的内边距提供 -->
          <TabsContent
            v-for="tab in tabs"
            :key="tab.kind"
            :value="tab.kind"
            class="mt-0!"
          >
            <NotificationFeed
              :entries="entriesByKind[tab.kind]"
              :empty-label="t('notification.empty', { kind: t(tab.labelKey) })"
              :loading="loading"
              @select="handleEntrySelect"
            />
          </TabsContent>
          <TabsContent
            v-for="entry in visiblePluginTabs"
            :key="entry.tab.key"
            :value="entry.tab.key"
            class="mt-0!"
          >
            <component
              :is="entry.tab.bellComponent"
              :controller="entry.controller"
              @selected="setOpen(false)"
            />
          </TabsContent>
        </Tabs>

        <!-- 查看全部入口：消息和公告打开“我的消息”页面，扩展页签由对应插件接管跳转 -->
        <div class="border-t divider-soft p-tight">
          <Button variant="ghost" size="sm" class="h-control-tight w-full text-xs text-muted-foreground" @click="handleViewAll">
            {{ activePluginTab?.tab.viewAllLabelKey ? t(activePluginTab.tab.viewAllLabelKey) : t('notification.viewAll') }}
          </Button>
        </div>
      </div>
      <FloatingArrow kind="popover" />
    </PopoverContent>
  </Popover>
</template>
