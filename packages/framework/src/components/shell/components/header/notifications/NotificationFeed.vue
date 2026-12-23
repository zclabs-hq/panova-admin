<script setup lang="ts">
import type { NotificationEntry } from '@panova/framework/composables/business'
import { MessageCategoryIcon, MessageInboxRow } from '@panova/framework/components/message'
import { useI18n } from 'vue-i18n'

// 通知中心的单个页签列表面板，消息和公告共用，这里只负责显示，打开详情和标记已读由父级 NotificationBell 处理
defineOptions({ name: 'NotificationFeed' })

const props = defineProps<{
  /** 当前页签可见的通知记录 */
  entries: NotificationEntry[]
  /** 此类别无通知时的提示 */
  emptyLabel: string
  /** 列表加载中 */
  loading?: boolean
}>()

const emit = defineEmits<{
  /** 点击单条：父级打开详情，详情打开后记为已读 */
  select: [entry: NotificationEntry]
}>()

const { t } = useI18n()
</script>

<template>
  <!-- 单类通知的列表：与我的消息列表同一排版，左侧图标，右侧标题和时间、摘要；未读加粗并带圆点 -->
  <!-- 固定高度并在内部滚动：切换 tab 时容器高度一致，避免弹层跳动 -->
  <div class="h-90 overflow-y-auto px-tight pb-tight">
    <ul v-if="props.entries.length > 0" class="col gap-1">
      <li
        v-for="entry in props.entries"
        :key="entry.id"
      >
        <MessageInboxRow
          :title="entry.title"
          :summary="entry.description"
          :time="entry.createdAt"
          :unread="!entry.read"
          @select="emit('select', entry)"
        >
          <template #icon>
            <MessageCategoryIcon :category="entry.category" :announcement="entry.kind === 'announcement'" />
          </template>
        </MessageInboxRow>
      </li>
    </ul>
    <div v-else class="row-center h-full text-caption-muted">
      {{ props.loading ? t('common.loading') : props.emptyLabel }}
    </div>
  </div>
</template>
