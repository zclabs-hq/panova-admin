<script setup lang="ts">
import { Pin } from '@lucide/vue'
import { formatCompactDateTime, formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { PlainButton } from '@panova/ui/components/ui-ext/plain-button'
import { cn } from '@panova/ui/lib/cn'
import { useI18n } from 'vue-i18n'

// 消息和公告共用列表行：第一行显示标题与时间，第二行显示标签与摘要；我的消息列表和顶栏通知共用
defineOptions({ name: 'MessageInboxRow' })

const props = withDefaults(defineProps<Props>(), {
  unread: false,
})

const emit = defineEmits<{
  /** 选中当前行 */
  select: []
}>()

/** 行首图标和摘要行的附加标签 */
defineSlots<{
  /** 行首的类别图标 */
  icon?: () => unknown
  /** 摘要前的标签，摘要为空时仍保留行高 */
  tags?: () => unknown
}>()

interface Props {
  /** 标题 */
  title: string
  /** 摘要 */
  summary?: Nullable<string>
  /** 收到或发布时间 */
  time?: Nullable<string>
  /** 是否未读 */
  unread?: boolean
  /** 是否为当前查看的条目 */
  active?: boolean
  /** 是否置顶 */
  pinned?: boolean
  /** 标题加粗但不显示未读圆点，用于不分已读未读的待办 */
  emphasized?: boolean
}

const { t } = useI18n()
</script>

<template>
  <PlainButton
    :class="cn(
      'row w-full gap-tight rounded-md p-tight text-left transition-colors hover:bg-accent focus-visible:ring-inset',
      props.active && 'option-row-selected',
    )"
    :aria-current="props.active ? 'true' : undefined"
    @click="emit('select')"
  >
    <slot name="icon" />
    <span class="col min-w-0 flex-1 gap-1">
      <span class="row h-5 w-full gap-tight leading-5">
        <span :class="cn('row-inline min-w-0 flex-1 gap-1 text-sm', props.unread || props.emphasized ? 'font-semibold text-foreground' : 'text-foreground/80')">
          <Pin v-if="props.pinned" class="size-3.5 shrink-0 text-primary" :aria-label="t('notification.pinned')" />
          <span class="truncate" :title="props.title">{{ props.title }}</span>
          <span v-if="props.unread" class="sr-only">{{ t('notification.unread') }}</span>
        </span>
        <time
          class="shrink-0 text-caption-muted"
          :datetime="props.time ?? undefined"
          :title="formatDisplayDateTime(props.time)"
        >
          {{ formatCompactDateTime(props.time) }}
        </time>
        <span :class="cn('size-1.5 shrink-0 rounded-full', props.unread ? 'bg-primary' : 'bg-transparent')" aria-hidden="true" />
      </span>
      <span class="row h-5 min-w-0 gap-tight overflow-hidden text-caption-muted">
        <span v-if="$slots.tags" class="row-inline shrink-0 gap-1">
          <slot name="tags" />
        </span>
        <span v-if="props.summary" class="min-w-0 flex-1 truncate" :title="props.summary">{{ props.summary }}</span>
      </span>
    </span>
  </PlainButton>
</template>
