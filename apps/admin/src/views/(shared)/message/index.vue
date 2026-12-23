<script setup lang="ts">
import { Bell } from '@lucide/vue'
import { EmptyState } from '@panova/framework/components/feedback'
import { MasterDetailLayout, PageMain } from '@panova/framework/components/page'
import { useI18n } from 'vue-i18n'
import AnnouncementBoardPane from './components/AnnouncementBoardPane.vue'
import MessageInboxList from './components/MessageInboxList.vue'
import MessageInboxPane from './components/MessageInboxPane.vue'
import { useMyMessagePage } from './composables/useMyMessagePage'

// 我的消息：左边是消息、公告或扩展页签列表，右边显示选中的内容，像邮箱一样左右查看
defineOptions({ name: 'MyMessage' })

const { t } = useI18n()

/** 页面状态 */
const ctx = useMyMessagePage()
</script>

<template>
  <PageMain>
    <MasterDetailLayout
      :master-default-size="32"
      :master-min-size="24"
      :master-max-size="45"
    >
      <template #master="{ showRecord }">
        <MessageInboxList :ctx="ctx" @select="showRecord" />
      </template>

      <template #detail>
        <AnnouncementBoardPane v-if="ctx.activeKind.value === 'announcement'" :board="ctx.board" />
        <EmptyState
          v-else-if="ctx.activePluginTab.value"
          class="h-full"
          :icon="Bell"
          :text="ctx.activePluginTab.value.tab.selectHintKey
            ? t(ctx.activePluginTab.value.tab.selectHintKey)
            : t('notification.empty', { kind: t(ctx.activePluginTab.value.tab.labelKey) })"
        />
        <MessageInboxPane v-else :ctx="ctx" />
      </template>
    </MasterDetailLayout>
  </PageMain>
</template>
