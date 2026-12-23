<script setup lang="ts">
import type { UseMessageTemplatePreviewReturn } from '../composables/useMessageTemplatePreview'
import { Bell, LoaderCircle } from '@lucide/vue'
import { MESSAGE_FRAME_SANDBOX, useMessageFrameDocument } from '@panova/framework/composables/business'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, IM_MESSAGE_CHANNELS, MESSAGE_CHANNEL } from '@panova/framework/enums'
import { NoticeBar } from '@panova/ui/components/ui-ext/notice-bar'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { IM_BODY_MAX, IM_TITLE_MAX, IN_APP_TITLE_MAX } from '../shared/template-form'

// 模板预览：用示例值按实际发送流程渲染，停止编辑后自动刷新；正文在禁用脚本的 iframe 中显示
defineOptions({ name: 'MessageTemplatePreviewPane' })

const props = defineProps<Props>()

interface Props {
  /** 渠道 */
  channel: MESSAGE_CHANNEL
  /** 语言 */
  locale: string
  /** 预览状态 */
  preview: UseMessageTemplatePreviewReturn
  /** 是否有预览权限 */
  canPreview: boolean
}

const { t } = useI18n()

/** 消息渠道字典 */
const channelDict = useDict(DICT_TYPE.MESSAGE_CHANNEL)

/** 是否为企业即时通讯渠道 */
const isImChannel = computed(() => IM_MESSAGE_CHANNELS.includes(props.channel))

/** 当前渠道和语言的预览结果；切换页签后旧结果不显示 */
const result = computed(() => {
  const value = props.preview.result.value

  return value && value.channel === props.channel && value.locale === props.locale
    ? value
    : null
})

/** 站内信正文按“我的消息”的样式渲染，颜色跟随当前主题 */
const inAppDocument = useMessageFrameDocument(() => result.value?.body)
</script>

<template>
  <section class="col min-h-0 gap-tight" :aria-label="t('page.system.messageTemplate.preview.title')">
    <div class="row-between gap-tight">
      <span class="text-title-compact">{{ t('page.system.messageTemplate.preview.title') }}</span>
      <span v-if="props.preview.loading.value && result" class="row-inline gap-1 text-caption-muted">
        <LoaderCircle class="size-3 motion-safe:animate-spin" aria-hidden="true" />
        {{ t('page.system.messageTemplate.preview.loading') }}
      </span>
    </div>

    <p v-if="!props.canPreview" class="state-dashed-muted">
      {{ t('page.system.messageTemplate.preview.noPermission') }}
    </p>
    <NoticeBar v-else-if="props.preview.error.value" as="p" tone="destructive" variant="bordered" class="break-words">
      {{ props.preview.error.value }}
    </NoticeBar>
    <p v-else-if="!result" class="state-dashed-muted">
      {{ t('page.system.messageTemplate.preview.loading') }}
    </p>

    <div v-else-if="props.channel === MESSAGE_CHANNEL.IN_APP" class="col min-h-0 flex-1 overflow-hidden rounded-md border bg-background">
      <div class="row gap-tight border-b px-base py-tight">
        <Bell class="size-4 shrink-0 text-primary" aria-hidden="true" />
        <span class="min-w-0 truncate text-sm font-medium">{{ result.title }}</span>
      </div>
      <iframe
        class="min-h-48 w-full flex-1"
        :sandbox="MESSAGE_FRAME_SANDBOX"
        :title="t('page.system.messageTemplate.preview.inAppFrame')"
        :srcdoc="inAppDocument"
      />
      <p v-if="result.truncated" class="px-base py-tight text-xs text-warning">
        {{ t('page.system.messageTemplate.preview.truncated', { title: IN_APP_TITLE_MAX }) }}
      </p>
    </div>

    <div v-else-if="props.channel === MESSAGE_CHANNEL.EMAIL" class="col min-h-0 flex-1 overflow-hidden rounded-md border bg-background">
      <div class="border-b px-base py-tight text-sm">
        <span class="text-muted-foreground">{{ t('page.system.messageTemplate.preview.subject') }}</span>
        <span class="font-medium break-words">{{ result.title }}</span>
      </div>
      <iframe
        class="min-h-120 w-full flex-1"
        sandbox=""
        :title="t('page.system.messageTemplate.preview.emailFrame')"
        :srcdoc="result.body ?? ''"
      />
    </div>

    <div v-else-if="isImChannel" class="col min-h-0 flex-1 overflow-hidden rounded-md border bg-background">
      <div class="row-between gap-tight border-b px-base py-tight">
        <div class="row min-w-0 gap-tight">
          <Bell class="size-4 shrink-0 text-primary" aria-hidden="true" />
          <span class="min-w-0 truncate text-sm font-medium">{{ result.title }}</span>
        </div>
        <span class="shrink-0 text-caption-muted">{{ channelDict.label(props.channel) }}</span>
      </div>
      <div class="min-h-48 flex-1 overflow-y-auto p-base text-sm break-words whitespace-pre-wrap">
        {{ result.body }}
      </div>
      <div class="col gap-1 border-t px-base py-tight">
        <p class="text-caption-muted">
          {{ t('page.system.messageTemplate.preview.imLength', { length: result.length }) }}
        </p>
        <p v-if="result.truncated" class="text-xs text-warning">
          {{ t('page.system.messageTemplate.preview.imTruncated', { title: IM_TITLE_MAX, body: IM_BODY_MAX }) }}
        </p>
      </div>
    </div>

    <div v-else class="col gap-tight">
      <p class="rounded-md border p-base text-sm break-words whitespace-pre-wrap">
        {{ result.preview }}
      </p>
      <p class="text-caption-muted" :title="t('page.system.messageTemplate.preview.smsHint')">
        {{ t('page.system.messageTemplate.preview.smsCount', { length: result.length, count: result.segments }) }}
      </p>
    </div>
  </section>
</template>
