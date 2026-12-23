<script setup lang="ts">
import type { InboxTab, PluginNotificationTabState } from '@panova/framework/composables/business'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { UseMyMessagePageReturn } from '../composables/useMyMessagePage'
import { CheckCheck, ListFilter, Search } from '@lucide/vue'
import { isNoticeablePriority, isReceiptPending, MessageCategoryIcon, MessageInboxRow, MessagePriorityTag, MessageUnreadCount } from '@panova/framework/components/message'
import { AsidePagination, AsidePanel } from '@panova/framework/components/page'
import { NOTIFICATION_TABS } from '@panova/framework/composables/business'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE } from '@panova/framework/enums'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { ResponsiveTabs } from '@panova/ui/components/ui-ext/responsive-tabs'
import { Button } from '@panova/ui/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@panova/ui/components/ui/tooltip'
import { cn } from '@panova/ui/lib/cn'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 消息和公告共用搜索、列表行与分页布局；业务数据和操作仍由各自状态提供；扩展页签由注册插件提供列表渲染
defineOptions({ name: 'MessageInboxList' })

const props = defineProps<Props>()

const emit = defineEmits<{
  /** 选中的投递 ID */
  select: [id: string]
}>()

interface Props {
  /** 我的消息页面状态 */
  ctx: UseMyMessagePageReturn
}

const { t } = useI18n()

/** 公告页签状态 */
const board = props.ctx.board

/** 公告栏目名称和配色 */
const sections = useDict(DICT_TYPE.ANNOUNCEMENT_SECTION)

/** 消息与公告始终显示，插件扩展页签按当前工作区能力追加 */
const tabOptions = computed<SelectOption<InboxTab>[]>(() => [
  ...NOTIFICATION_TABS.map(tab => ({
    value: tab.kind,
    label: t(tab.labelKey),
  })),
  ...props.ctx.visiblePluginTabs.value.map(entry => ({
    value: entry.tab.key,
    label: t(entry.tab.labelKey),
  })),
])

/** 当前可见插件扩展页签的映射 */
const pluginTabMap = computed(() => {
  const entries = new Map<string, PluginNotificationTabState>()

  for (const entry of props.ctx.visiblePluginTabs.value) {
    entries.set(entry.tab.key, entry)
  }
  return entries
})

/** 当前是否查看公告 */
const isAnnouncement = computed(() => props.ctx.activeKind.value === 'announcement')

/** 当前激活的插件扩展页签 */
const activePluginTab = computed(() => props.ctx.activePluginTab.value)

/**
 * 读取指定页签对应的插件扩展状态
 *
 * @param key 页签标识
 * @returns 插件扩展状态
 */
function findPluginTab(key: string): PluginNotificationTabState | undefined {
  return pluginTabMap.value.get(key)
}

/**
 * 读取插件扩展页签的未读或待办计数
 *
 * @param key 页签标识
 * @returns 计数
 */
function pluginCountOf(key: string): number {
  return findPluginTab(key)?.controller.count.value ?? 0
}

/**
 * 格式化插件扩展页签的计数读屏文案
 *
 * @param key 页签标识
 * @returns 读屏文案
 */
function pluginBadgeLabelOf(key: string): string | undefined {
  const entry = findPluginTab(key)

  if (!entry?.tab.badgeLabelKey) {
    return undefined
  }
  return t(entry.tab.badgeLabelKey, { count: entry.controller.count.value })
}

/** 两个页签共用搜索、加载、分页、打开和全部已读接口 */
const activeList = computed(() => isAnnouncement.value ? board : props.ctx)

/** 列表为空时的提示：加载中，或按页签说明没有内容 */
const emptyText = computed(() => {
  if (activeList.value.loading.value) {
    return t('common.loading')
  }
  return isAnnouncement.value
    ? t('page.message.announcement.empty')
    : t('page.message.empty')
})

/** 将两类记录转换成相同的列表展示字段 */
const rows = computed(() => isAnnouncement.value
  ? board.rows.value.map(row => ({
      id: row.id,
      title: row.title,
      summary: row.summary,
      time: row.publishedAt,
      unread: row.readAt == null,
      pinned: row.top,
      category: undefined,
      priority: row.urgency,
      sectionCode: row.sectionCode,
      receiptPending: isReceiptPending(row),
    }))
  : props.ctx.rows.value.map(row => ({
      id: row.id,
      title: row.title || t('page.message.untitled'),
      summary: row.summary,
      time: row.createdAt,
      unread: row.readAt == null,
      pinned: false,
      category: row.category,
      priority: row.priority,
      sectionCode: undefined,
      receiptPending: false,
    })))

/** 当前页签是否只看未读 */
const unreadOnly = computed(() => activeList.value.unreadOnly.value)

/** 当前页签没有未读时不能全部已读 */
const readAllDisabled = computed(() => props.ctx.counts.value[isAnnouncement.value ? 'announcement' : 'message'] === 0)

/** 当前页签的全部已读文案 */
const readAllLabel = computed(() => isAnnouncement.value
  ? t('page.message.announcement.readAll')
  : t('notification.markAllRead'))

/** 切换当前页签的只看未读 */
function toggleUnreadOnly() {
  activeList.value.setUnreadOnly(!unreadOnly.value)
}

/** 当前页签全部标为已读 */
function handleReadAll() {
  void activeList.value.readAll()
}

/**
 * 按当前页签打开消息或公告
 *
 * @param id 投递或公告 ID
 */
function handleSelect(id: string) {
  void activeList.value.open(id)
  emit('select', id)
}
</script>

<template>
  <AsidePanel>
    <template #header>
      <ResponsiveTabs
        :model-value="props.ctx.activeKind.value"
        :options="tabOptions"
        :label="t('notification.title')"
        @update:model-value="props.ctx.setActiveKind"
      >
        <template #suffix="{ option }">
          <MessageUnreadCount
            v-if="findPluginTab(option.value)"
            :count="pluginCountOf(option.value)"
            :label="pluginBadgeLabelOf(option.value)"
          />
          <MessageUnreadCount
            v-else-if="option.value === 'message' || option.value === 'announcement'"
            :count="props.ctx.counts.value[option.value]"
          />
        </template>
      </ResponsiveTabs>
    </template>
    <template v-if="!activePluginTab" #actions>
      <div class="row gap-1">
        <Tooltip>
          <TooltipTrigger as-child>
            <ActionIconButton
              :label="t('page.message.announcement.unreadOnly')"
              :tooltip="false"
              :aria-pressed="unreadOnly"
              @click="toggleUnreadOnly"
            >
              <ListFilter class="size-4" />
            </ActionIconButton>
          </TooltipTrigger>
          <TooltipContent>{{ t('page.message.announcement.unreadOnly') }}</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger as-child>
            <ActionIconButton
              :label="readAllLabel"
              :tooltip="false"
              :disabled="readAllDisabled"
              @click="handleReadAll"
            >
              <CheckCheck class="size-4" />
            </ActionIconButton>
          </TooltipTrigger>
          <TooltipContent>{{ readAllLabel }}</TooltipContent>
        </Tooltip>
      </div>
    </template>

    <template v-if="!activePluginTab" #before-content>
      <div class="shrink-0 p-tight">
        <TextInput
          :model-value="activeList.keyword.value"
          :placeholder="t('page.message.searchPlaceholder')"
          @update:model-value="(v) => activeList.setKeyword(String(v ?? ''))"
        >
          <template #prefix>
            <Search class="size-4" />
          </template>
        </TextInput>
      </div>
    </template>

    <component
      :is="activePluginTab.tab.pageComponent"
      v-if="activePluginTab"
      :controller="activePluginTab.controller"
    />
    <p v-else-if="rows.length === 0" class="state-empty-muted">
      {{ emptyText }}
    </p>
    <ul v-else class="col gap-1">
      <li v-for="row in rows" :key="row.id">
        <MessageInboxRow
          :title="row.title"
          :summary="row.summary"
          :time="row.time"
          :unread="row.unread"
          :active="activeList.selectedId.value === row.id"
          :pinned="row.pinned"
          @select="handleSelect(row.id)"
        >
          <template #icon>
            <MessageCategoryIcon :category="row.category" :announcement="isAnnouncement" />
          </template>
          <template v-if="row.sectionCode || isNoticeablePriority(row.priority) || row.receiptPending" #tags>
            <span v-if="row.sectionCode" :class="cn(BADGE_BASE_CLASS, sections.colorClass(row.sectionCode))">
              {{ sections.label(row.sectionCode) }}
            </span>
            <MessagePriorityTag :priority="row.priority" />
            <span v-if="row.receiptPending" :class="cn(BADGE_BASE_CLASS, TONE_CLASS.warning)">
              {{ t('notification.announcement.receiptPending') }}
            </span>
          </template>
        </MessageInboxRow>
      </li>
    </ul>

    <template #footer>
      <Button
        v-if="activePluginTab"
        variant="ghost"
        size="sm"
        class="w-full text-muted-foreground"
        @click="activePluginTab.controller.viewAll()"
      >
        {{ activePluginTab.tab.viewAllLabelKey ? t(activePluginTab.tab.viewAllLabelKey) : t('notification.viewAll') }}
      </Button>
      <AsidePagination
        v-else
        :page-state="activeList.pageState.value"
        :page-sizes="props.ctx.pageSizes"
        :loading="activeList.loading.value"
        @page-change="activeList.handlePageChange"
        @page-size-change="activeList.handlePageSizeChange"
      />
    </template>
  </AsidePanel>
</template>
