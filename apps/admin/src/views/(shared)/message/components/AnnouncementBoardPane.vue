<script setup lang="ts">
import type { UseMyAnnouncementBoardReturn } from '../composables/useMyAnnouncementBoard'
import { CircleCheck, Megaphone } from '@lucide/vue'
import { isReceiptPending, MessageCategoryIcon, MessagePriorityTag } from '@panova/framework/components/message'
import { useDict } from '@panova/framework/composables/useDict'
import { ANNOUNCEMENT_READ_REQUIREMENT, DICT_TYPE } from '@panova/framework/enums'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { cn } from '@panova/ui/lib/cn'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import MessageContentPane from './MessageContentPane.vue'

// 公告只提供发布信息和回执操作，正文与附件复用消息查看面板
defineOptions({ name: 'AnnouncementBoardPane' })

const props = defineProps<{
  /** 我的公告状态 */
  board: UseMyAnnouncementBoardReturn
}>()

const { t } = useI18n()

/** 阅读要求字典 */
const readRequirementDict = useDict(DICT_TYPE.ANNOUNCEMENT_READ_REQUIREMENT)

/** 公告栏目名称 */
const sections = useDict(DICT_TYPE.ANNOUNCEMENT_SECTION)

/** 当前查看的公告 */
const announcement = computed(() => props.board.current.value)
</script>

<template>
  <MessageContentPane
    :selected="announcement != null"
    :loading="props.board.busy.value"
    :empty-icon="Megaphone"
    :empty-text="t('page.message.announcement.selectHint')"
    :title="announcement?.title"
    :category="announcement?.sectionCode ? sections.label(announcement.sectionCode) : t('notification.tabAnnouncement')"
    :time="announcement?.publishedAt"
    :content="announcement?.content"
    :attachments="announcement?.attachments"
    @download="props.board.download"
  >
    <template #icon>
      <MessageCategoryIcon announcement size="lg" />
    </template>
    <template v-if="announcement" #metadata>
      <span v-if="announcement.platform" :class="cn(BADGE_BASE_CLASS, TONE_CLASS.info)">
        {{ t('notification.announcement.platform') }}
      </span>
      <MessagePriorityTag :priority="announcement.urgency" />
      <span v-if="announcement.readRequirement !== ANNOUNCEMENT_READ_REQUIREMENT.NONE" :class="cn(BADGE_BASE_CLASS, TONE_CLASS.warning)">
        {{ readRequirementDict.label(announcement.readRequirement) }}
      </span>
      <span v-if="announcement.announcementNo" class="font-mono">{{ announcement.announcementNo }}</span>
      <span v-if="announcement.publishDeptName">{{ announcement.publishDeptName }}</span>
      <span v-if="announcement.expireAt">
        {{ t('page.message.announcement.expireAt', { time: formatDisplayDateTime(announcement.expireAt) }) }}
      </span>
    </template>
    <template v-if="announcement?.readRequirement === ANNOUNCEMENT_READ_REQUIREMENT.RECEIPT" #footer>
      <span class="text-caption-muted">
        <template v-if="announcement.receiptAt">
          {{ t('page.message.announcement.receiptAt', { time: formatDisplayDateTime(announcement.receiptAt) }) }}
        </template>
        <template v-else-if="announcement.receiptDeadline">
          {{ t('notification.announcement.receiptDeadline', { time: formatDisplayDateTime(announcement.receiptDeadline) }) }}
        </template>
      </span>
      <LoadingButton v-if="isReceiptPending(announcement)" type="button" size="sm" :loading="props.board.busy.value" @click="props.board.submitReceipt">
        <template #icon>
          <CircleCheck aria-hidden="true" />
        </template>
        {{ t('notification.announcement.receipt') }}
      </LoadingButton>
    </template>
  </MessageContentPane>
</template>
