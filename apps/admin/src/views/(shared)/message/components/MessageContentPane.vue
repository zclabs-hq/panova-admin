<script setup lang="ts">
import type { MessageAttachmentResult } from '@panova/framework/service/api'
import type { Component } from 'vue'
import { Download, Paperclip } from '@lucide/vue'
import { MESSAGE_FRAME_SANDBOX, useMessageFrameDocument } from '@panova/framework/composables/business'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { cn } from '@panova/ui/lib/cn'
import { formatFileSize } from '@panova/utils/file'
import { isPresent } from '@panova/utils/value'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 消息和公告共用查看面板；业务标签和操作由各自的数据来源补充
defineOptions({ name: 'MessageContentPane' })

const props = withDefaults(defineProps<{
  /** 是否已选中一条记录 */
  selected: boolean
  /** 详情加载状态 */
  loading: boolean
  /** 未选中时的图标 */
  emptyIcon: Component
  /** 未选中时的提示 */
  emptyText: string
  /** 标题 */
  title?: Nullable<string>
  /** 消息分类或公告栏目 */
  category: string
  /** 收到或发布时间 */
  time?: Nullable<string>
  /** 正文 */
  content?: Nullable<string>
  /** 已核对可用状态的附件 */
  attachments?: MessageAttachmentResult[]
}>(), {
  attachments: () => [],
})

const emit = defineEmits<{
  /** 下载指定附件 */
  download: [attachment: MessageAttachmentResult]
}>()

/** 数据来源只补充元信息和操作，共用面板负责布局 */
defineSlots<{
  /** 消息分类图标或公告喇叭 */
  icon: () => unknown
  /** 优先级、发布来源等补充信息 */
  metadata?: () => unknown
  /** 详情头部操作 */
  actions?: () => unknown
  /** 回执或业务跳转等底部操作 */
  footer?: () => unknown
}>()

const { t } = useI18n()

/** 详情标题；消息标题是可选字段，没有时显示占位文案 */
const title = computed(() => props.title || t('page.message.untitled'))

/** 正文是 HTML，放进禁用脚本的隔离 iframe，正文主题和链接处理沿用消息规范 */
const htmlDocument = useMessageFrameDocument(() => props.content)
</script>

<template>
  <section class="col h-full min-h-0 overflow-hidden rounded-md surface-raised">
    <div v-if="!props.selected" class="state-fill-muted gap-tight">
      <component :is="props.emptyIcon" class="size-8 opacity-60" aria-hidden="true" />
      {{ props.loading ? t('common.loading') : props.emptyText }}
    </div>

    <template v-else>
      <header class="row shrink-0 gap-tight border-b p-base">
        <slot name="icon" />
        <div class="col min-w-0 flex-1 gap-1">
          <h2 class="text-title-lg break-words">
            {{ title }}
          </h2>
          <div class="row-inline flex-wrap gap-x-tight gap-y-1 text-caption-muted">
            <span>{{ props.category }}</span>
            <template v-if="props.time">
              <span aria-hidden="true">·</span>
              <time :datetime="props.time">{{ formatDisplayDateTime(props.time) }}</time>
            </template>
            <slot name="metadata" />
          </div>
        </div>
        <div v-if="$slots.actions" class="row shrink-0 gap-tight">
          <slot name="actions" />
        </div>
      </header>

      <iframe
        :srcdoc="htmlDocument"
        :title="title"
        :sandbox="MESSAGE_FRAME_SANDBOX"
        class="min-h-0 w-full flex-1"
      />

      <div v-if="props.attachments.length > 0" class="col max-h-40 shrink-0 gap-tight overflow-y-auto border-t px-base py-tight">
        <span class="text-caption-muted">{{ t('page.message.attachments') }}</span>
        <ul class="col gap-tight">
          <li v-for="item in props.attachments" :key="item.id" class="row min-w-0 gap-tight text-sm">
            <Paperclip class="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span :class="cn('min-w-0 truncate', !item.available && 'text-muted-foreground line-through')" :title="isPresent(item.name) ? item.name : item.id">{{ isPresent(item.name) ? item.name : item.id }}</span>
            <span v-if="isPresent(item.sizeBytes)" class="shrink-0 text-caption-muted">{{ formatFileSize(item.sizeBytes) }}</span>
            <ActionIconButton v-if="item.available" :label="t('file.download')" @click="emit('download', item)">
              <Download aria-hidden="true" />
            </ActionIconButton>
            <span v-else class="shrink-0 text-caption-muted">{{ t('page.message.attachmentUnavailable') }}</span>
          </li>
        </ul>
      </div>

      <footer v-if="$slots.footer" class="row-between shrink-0 flex-wrap gap-tight border-t px-base py-tight">
        <slot name="footer" />
      </footer>
    </template>
  </section>
</template>
