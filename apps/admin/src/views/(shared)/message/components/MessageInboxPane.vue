<script setup lang="ts">
import type { UseMyMessagePageReturn } from '../composables/useMyMessagePage'
import { ExternalLink, Inbox, Mail, MailOpen } from '@lucide/vue'
import { MessageCategoryIcon, MessagePriorityTag } from '@panova/framework/components/message'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, MESSAGE_CATEGORY } from '@panova/framework/enums'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { Button } from '@panova/ui/components/ui/button'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import MessageContentPane from './MessageContentPane.vue'

// 站内信只提供数据、分类和操作，查看布局由共用面板维护
defineOptions({ name: 'MessageInboxPane' })

const props = defineProps<{
  /** 我的消息页面状态 */
  ctx: UseMyMessagePageReturn
}>()

const { t } = useI18n()

/** 消息分类字典 */
const categoryDict = useDict(DICT_TYPE.MESSAGE_CATEGORY)

/** 当前查看的消息 */
const message = computed(() => props.ctx.current.value)

/** 消息分类是可选字段，没有分类时按系统通知显示 */
const category = computed(() => message.value?.category ?? MESSAGE_CATEGORY.SYSTEM)
</script>

<template>
  <MessageContentPane
    :selected="message != null"
    :loading="props.ctx.busy.value"
    :empty-icon="Inbox"
    :empty-text="t('page.message.selectHint')"
    :title="message?.title"
    :category="categoryDict.label(category)"
    :time="message?.createdAt"
    :content="message?.content"
    :attachments="message?.attachments"
    @download="props.ctx.download"
  >
    <template #icon>
      <MessageCategoryIcon :category="message?.category" size="lg" />
    </template>
    <template v-if="message" #metadata>
      <MessagePriorityTag :priority="message.priority" />
    </template>
    <template v-if="message" #actions>
      <LoadingButton
        type="button"
        variant="ghost"
        size="sm"
        class="text-muted-foreground"
        :loading="props.ctx.busy.value"
        @click="props.ctx.toggleRead"
      >
        <template #icon>
          <component :is="message.readAt ? Mail : MailOpen" aria-hidden="true" />
        </template>
        {{ message.readAt ? t('page.message.markUnread') : t('page.message.markRead') }}
      </LoadingButton>
    </template>
    <template v-if="message?.actionRoute" #footer>
      <Button type="button" size="sm" class="ml-auto" @click="props.ctx.handleAction(message)">
        <ExternalLink class="size-4" aria-hidden="true" />
        {{ t('page.message.openAction') }}
      </Button>
    </template>
  </MessageContentPane>
</template>
