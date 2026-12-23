<script setup lang="ts">
import type { MessageDeliveryResult } from '@panova/framework/service/api'
import type { Tone } from '@panova/ui/lib/tone'
import { Eye, EyeOff, RotateCcw, X } from '@lucide/vue'
import { MESSAGE_DELIVERY_STATUS } from '@panova/framework/enums'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { Button } from '@panova/ui/components/ui/button'
import { cn } from '@panova/ui/lib/cn'
import { TONE_STYLES } from '@panova/ui/lib/tone'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 投递明细中展开的一条投递：渠道和重试按钮，下方“名称 值”按两组列对齐排开，标题、服务商编号和错误独占一行
defineOptions({ name: 'MessageDeliveryPanel' })

const props = defineProps<Props>()

const emit = defineEmits<{
  /** 重试这条投递 */
  retry: [row: MessageDeliveryResult]
  /** 查看或隐藏完整地址 */
  toggleAddress: [row: MessageDeliveryResult]
  /** 收起明细 */
  collapse: []
}>()

interface Props {
  /** 投递 */
  item: MessageDeliveryResult
  /** 渠道名称 */
  channelLabel: string
  /** 是否显示重试按钮 */
  retryable: boolean
  /** 是否可以查看完整地址 */
  addressViewable: boolean
  /** 已查看的完整地址，未查看时为空 */
  fullAddress?: string
  /** 正在读取完整地址 */
  addressLoading?: boolean
}

/** 明细中的一项 */
interface DeliveryField {
  name: string
  value: string
  /** 独占一行，用于标题、长编号和错误 */
  wide?: boolean
  /** 值的文字颜色 */
  tone?: Extract<Tone, 'muted' | 'destructive'>
}

const { t } = useI18n()

/**
 * 明细项名称按字段名取对应文案
 *
 * @param name 明细项的字段名
 * @returns 翻译后的名称
 */
function fieldLabel(name: string): string {
  return t(`page.system.messageRecord.deliveries.field.${name}`)
}

/** 跳过的投递，原因用次要文字显示 */
const skipped = computed(() => props.item.status === MESSAGE_DELIVERY_STATUS.SKIPPED)

/**
 * 标题在最前，随后按先后列出各时间点，再列地址、账号等，服务商编号和错误放在最后；空值不显示
 * 已发出的投递不显示生成时间，站内信的生成时间可能晚于消息发送时间
 */
const fields = computed<DeliveryField[]>(() => {
  const row = props.item

  return [
    { name: 'title', value: row.title ?? '', wide: true },
    {
      name: 'createdAt',
      value: row.createdAt && !row.sentAt
        ? formatDisplayDateTime(row.createdAt)
        : '',
    },
    {
      name: 'sentAt',
      value: row.sentAt
        ? formatDisplayDateTime(row.sentAt)
        : '',
    },
    {
      name: 'readAt',
      value: row.readAt
        ? formatDisplayDateTime(row.readAt)
        : '',
    },
    {
      name: 'nextAttemptAt',
      value: row.nextAttemptAt && row.status === MESSAGE_DELIVERY_STATUS.PENDING
        ? formatDisplayDateTime(row.nextAttemptAt)
        : '',
    },
    {
      name: 'attempts',
      value: row.attemptCount > 0
        ? String(row.attemptCount)
        : '',
    },
    { name: 'address', value: props.fullAddress ?? row.addressMask ?? '' },
    { name: 'account', value: row.channelCode ?? '' },
    { name: 'locale', value: row.locale ?? '' },
    { name: 'providerMessageId', value: row.providerMessageId ?? '', wide: true },
    {
      name: skipped.value ? 'skipReason' : 'error',
      value: row.lastError ?? '',
      wide: true,
      tone: skipped.value ? 'muted' : 'destructive',
    } satisfies DeliveryField,
  ].filter(field => field.value !== '')
})
</script>

<template>
  <section class="@container col gap-1 px-base py-tight">
    <div class="row-between gap-tight">
      <span class="text-title-compact">{{ props.channelLabel }}</span>
      <span class="row-inline shrink-0 gap-tight">
        <Button v-if="props.retryable" type="button" variant="ghost" size="sm" @click="emit('retry', props.item)">
          <RotateCcw class="size-4" aria-hidden="true" />
          {{ t('common.retry') }}
        </Button>
        <ActionIconButton :label="t('page.system.messageRecord.deliveries.collapse')" variant="ghost" @click="emit('collapse')">
          <X class="size-3.5" aria-hidden="true" />
        </ActionIconButton>
      </span>
    </div>

    <!-- 窄时一组“名称 值”，宽时两组；名称列按最长的名称对齐，独占一行的项从第一列开始 -->
    <dl
      v-if="fields.length > 0"
      class="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-base gap-y-1 text-sm @lg:grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,1fr)]"
    >
      <template v-for="field in fields" :key="field.name">
        <dt :class="cn('whitespace-nowrap text-muted-foreground', field.wide && '@lg:col-start-1')">
          {{ fieldLabel(field.name) }}
        </dt>
        <dd
          :class="cn(
            'min-w-0 break-all',
            field.wide && '@lg:col-span-3',
            field.tone && TONE_STYLES[field.tone].text,
          )"
        >
          <span v-if="field.name === 'address' && props.addressViewable" class="row-inline gap-1">
            <span class="min-w-0 break-all">{{ field.value }}</span>
            <ActionIconButton
              :label="t(props.fullAddress ? 'page.system.messageRecord.deliveries.hideAddress' : 'page.system.messageRecord.deliveries.showAddress')"
              :loading="props.addressLoading"
              @click="emit('toggleAddress', props.item)"
            >
              <EyeOff v-if="props.fullAddress" class="size-3.5" aria-hidden="true" />
              <Eye v-else class="size-3.5" aria-hidden="true" />
            </ActionIconButton>
          </span>
          <template v-else>
            {{ field.value }}
          </template>
        </dd>
      </template>
    </dl>
  </section>
</template>
