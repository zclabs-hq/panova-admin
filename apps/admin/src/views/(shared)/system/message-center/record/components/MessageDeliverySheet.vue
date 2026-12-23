<script setup lang="ts">
import type { MessageDeliveryReceiverResult, MessageDeliveryResult } from '@panova/framework/service/api'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { UseMessageDeliveriesReturn } from '../composables/useMessageDeliveries'
import { ChevronDown, RefreshCw, RotateCcw } from '@lucide/vue'
import { LoadingState } from '@panova/framework/components/feedback'
import { ConfirmDialog, FormSheet, LabeledCheckbox } from '@panova/framework/components/form'
import { MessageStatusBadge } from '@panova/framework/components/message'
import { AsidePagination } from '@panova/framework/components/page'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, MESSAGE_CHANNEL, MESSAGE_CHANNELS, MESSAGE_DELIVERY_STATUS } from '@panova/framework/enums'
import { formatDateTime, formatDisplayDateTime, MONTH_DAY_MINUTE_FORMAT } from '@panova/framework/lib/dayjs'
import { useAuthStore } from '@panova/framework/stores/auth'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { InputGroupLabel, InputGroupSelect, InputGroupTextInput } from '@panova/ui/components/ui-ext/input-group'
import { PlainButton } from '@panova/ui/components/ui-ext/plain-button'
import { InputGroup } from '@panova/ui/components/ui/input-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@panova/ui/components/ui/tooltip'
import { cn } from '@panova/ui/lib/cn'
import { joinDisplayParts, toDisplayText } from '@panova/utils/display'
import { isEnumValue, isPresent } from '@panova/utils/value'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { canRetryDelivery } from '../composables/useMessageDeliveries'
import { getMessageRecordTitle } from '../shared/record-title'
import MessageDeliveryPanel from './MessageDeliveryPanel.vue'

// 按渠道和接收人展示投递进度，支持筛选、展开明细和重试
defineOptions({ name: 'MessageDeliverySheet' })

const props = defineProps<Props>()

interface Props {
  /** 投递明细状态 */
  deliveries: UseMessageDeliveriesReturn
}

/** 渠道进度中的一段 */
interface StatusSegment {
  status: MESSAGE_DELIVERY_STATUS
  count: number
}

/** 一个渠道的投递进度 */
interface ChannelOverview {
  channel: MESSAGE_CHANNEL
  total: number
  succeeded: number
  segments: StatusSegment[]
}

/** 格子里的一行说明 */
interface CellSummary {
  text: string
  /** 完整内容，文字被截断时悬停查看 */
  title: string
  /** 失败说明用红色，其余为次要文字 */
  danger: boolean
}

/** 列表中的一格：接收人在某个渠道的投递 */
interface ReceiverCell {
  channel: MESSAGE_CHANNEL
  /** 没有发往该渠道时为空 */
  delivery?: MessageDeliveryResult
  summary: Nullable<CellSummary>
  /** 格子里显示的脱敏地址，不需要时为空字符串 */
  address: string
  /** 格子里可以直接重试 */
  retryable: boolean
  expanded: boolean
}

/** 列表中的一行 */
interface ReceiverRow {
  receiver: MessageDeliveryReceiverResult
  name: string
  cells: ReceiverCell[]
  /** 已展开的投递，按渠道顺序 */
  opened: MessageDeliveryResult[]
}

/** 状态的展示顺序 */
const STATUS_ORDER = Object.values(MESSAGE_DELIVERY_STATUS)

/** 进度条和图例圆点的颜色，与状态徽标同色系 */
const STATUS_DOT_CLASS: Record<MESSAGE_DELIVERY_STATUS, string> = {
  [MESSAGE_DELIVERY_STATUS.PENDING]: 'bg-muted-foreground/40',
  [MESSAGE_DELIVERY_STATUS.SENDING]: 'bg-primary',
  [MESSAGE_DELIVERY_STATUS.SUCCEEDED]: 'bg-success',
  [MESSAGE_DELIVERY_STATUS.FAILED]: 'bg-destructive',
  [MESSAGE_DELIVERY_STATUS.CANCELED]: 'bg-muted-foreground/25',
  [MESSAGE_DELIVERY_STATUS.SKIPPED]: 'bg-muted-foreground/25',
}

const { t } = useI18n()

/** 消息渠道字典 */
const channelDict = useDict(DICT_TYPE.MESSAGE_CHANNEL)

/** 投递状态字典 */
const deliveryStatusDict = useDict(DICT_TYPE.MESSAGE_DELIVERY_STATUS)

/** 当前身份的按钮权限 */
const authStore = useAuthStore()

/** 是否可以重试 */
const canRetry = computed(() => props.deliveries.message.value?.writable === true && authStore.hasPerm('sys:message-record:retry'))

/** 是否可以查看完整地址 */
const canViewAddress = computed(() => authStore.hasPerm('sys:message-record:view-address'))

/** 展开的格子，键为“接收人标识|渠道” */
const expanded = ref<string[]>([])

/** 统计中的投递数 */
const counts = computed(() => props.deliveries.stats.value?.counts ?? [])

/** 本条消息实际投递过的渠道，决定进度卡片和列表的渠道列 */
const channels = computed(() => {
  const present = new Set<MESSAGE_CHANNEL>([
    ...counts.value.filter(item => item.count > 0).map(item => item.channel),
    ...props.deliveries.rows.value.flatMap(receiver => receiver.deliveries.map(item => item.channel)),
  ])

  return MESSAGE_CHANNELS.filter(channel => present.has(channel))
})

/** 各渠道的投递进度，状态按固定顺序排列，没有投递的状态不显示 */
const overview = computed<ChannelOverview[]>(() => channels.value.map((channel) => {
  const segments = STATUS_ORDER
    .map(status => ({
      status,
      count: counts.value.filter(item => item.channel === channel && item.status === status).reduce((sum, item) => sum + item.count, 0),
    }))
    .filter(item => item.count > 0)

  return {
    channel,
    total: segments.reduce((sum, item) => sum + item.count, 0),
    succeeded: segments.find(item => item.status === MESSAGE_DELIVERY_STATUS.SUCCEEDED)?.count ?? 0,
    segments,
  }
}))

/** 渠道下拉选项：本条消息投递过的渠道 */
const channelOptions = computed<SelectOption[]>(() => channels.value.map(value => ({
  value,
  label: channelDict.label(value),
})))

/** 投递状态下拉选项 */
const statusOptions = deliveryStatusDict.options

/** 列表的列宽：接收人一列，每个渠道一列 */
const gridColumns = computed(() => `minmax(8rem, 12rem) repeat(${Math.max(channels.value.length, 1)}, minmax(0, 1fr))`)

/** 查看的消息 */
const message = computed(() => props.deliveries.message.value)

/** 抽屉说明，带出消息标题或场景 */
const description = computed(() => message.value
  ? t('page.system.messageRecord.deliveries.description', {
      name: getMessageRecordTitle(message.value),
    })
  : '')

/** 是否设置了任一筛选 */
const filtered = computed(() => props.deliveries.keyword.value.trim() !== ''
  || props.deliveries.channel.value !== ''
  || props.deliveries.status.value !== ''
  || props.deliveries.abnormal.value)

/**
 * 单元格内的时间只显示到分钟，省去年份
 *
 * @param value 时间
 * @returns 月日时分
 */
function shortTime(value: string): string {
  return formatDateTime(value, MONTH_DAY_MINUTE_FORMAT)
}

/**
 * 选择渠道，清除时回到全部渠道
 *
 * @param value 选中的渠道
 */
function changeChannel(value: unknown) {
  props.deliveries.setChannel(isEnumValue(MESSAGE_CHANNEL, value)
    ? value
    : '')
}

/**
 * 选择投递状态，清除时回到全部状态
 *
 * @param value 选中的状态
 */
function changeStatus(value: unknown) {
  props.deliveries.setStatus(isEnumValue(MESSAGE_DELIVERY_STATUS, value)
    ? value
    : '')
}

/**
 * 进度卡片里的状态是否正在筛选
 *
 * @param channel 渠道
 * @param status 状态
 * @returns 渠道和状态都与当前筛选一致时为 true
 */
function isSegmentActive(channel: MESSAGE_CHANNEL, status: MESSAGE_DELIVERY_STATUS): boolean {
  return props.deliveries.channel.value === channel && props.deliveries.status.value === status
}

/**
 * 点击进度卡片里的状态：按该渠道和状态筛选，再点一次清除
 *
 * @param channel 渠道
 * @param status 状态
 */
function selectSegment(channel: MESSAGE_CHANNEL, status: MESSAGE_DELIVERY_STATUS) {
  if (isSegmentActive(channel, status)) {
    props.deliveries.setChannel('')
    props.deliveries.setStatus('')
    return
  }
  props.deliveries.setChannel(channel)
  props.deliveries.setStatus(status)
}

/**
 * 接收人的显示名称
 *
 * @param receiver 接收人
 * @returns 名称，缺失时用脱敏地址
 */
function nameOf(receiver: MessageDeliveryReceiverResult): string {
  return isPresent(receiver.receiverName)
    ? receiver.receiverName
    : toDisplayText(receiver.deliveries.find(item => item.addressMask)?.addressMask)
}

/**
 * 投递失败以外的单元格说明，用次要文字显示
 *
 * @param text 显示的文字
 * @param title 悬停提示，默认与文字相同
 * @returns 次要文字样式的说明
 */
function plain(text: string, title = text): CellSummary {
  return { text, title, danger: false }
}

/**
 * 投递失败时单元格的说明，悬停显示完整原因
 *
 * @param text 显示的文字
 * @returns 红色文字样式的说明
 */
function danger(text: string): CellSummary {
  return { text, title: text, danger: true }
}

/**
 * 格子里的一行说明：成功显示已读或发送时间，失败和跳过显示原因，等待显示下次尝试时间
 *
 * @param row 投递
 * @returns 说明，没有可说明的内容时为空
 */
function summaryOf(row: MessageDeliveryResult): Nullable<CellSummary> {
  switch (row.status) {
    case MESSAGE_DELIVERY_STATUS.SUCCEEDED:
      if (row.channel === MESSAGE_CHANNEL.IN_APP) {
        return row.readAt
          ? plain(t('page.system.messageRecord.deliveries.cell.read', {
              time: shortTime(row.readAt),
            }), formatDisplayDateTime(row.readAt))
          : plain(t('page.system.messageRecord.deliveries.cell.unread'))
      }
      return row.sentAt
        ? plain(t('page.system.messageRecord.deliveries.cell.sent', {
            time: shortTime(row.sentAt),
          }), formatDisplayDateTime(row.sentAt))
        : null
    case MESSAGE_DELIVERY_STATUS.FAILED:
      return row.lastError
        ? danger(row.lastError)
        : null
    case MESSAGE_DELIVERY_STATUS.SKIPPED:
      return row.lastError
        ? plain(row.lastError)
        : null
    case MESSAGE_DELIVERY_STATUS.PENDING:
      return row.nextAttemptAt
        ? plain(t('page.system.messageRecord.deliveries.cell.nextAttempt', {
            time: shortTime(row.nextAttemptAt),
          }), formatDisplayDateTime(row.nextAttemptAt))
        : plain(t('page.system.messageRecord.deliveries.cell.waiting'))
    case MESSAGE_DELIVERY_STATUS.SENDING:
      return plain(t('page.system.messageRecord.deliveries.cell.sending'))
    default:
      return null
  }
}

/**
 * 格子的展开标识
 *
 * @param receiver 接收人
 * @param channel 渠道
 * @returns 接收人标识加渠道
 */
function cellKey(receiver: MessageDeliveryReceiverResult, channel: MESSAGE_CHANNEL): string {
  return `${receiver.receiverKey}|${channel}`
}

/**
 * 展开或收起某个渠道的明细
 *
 * @param receiver 接收人
 * @param channel 渠道
 */
function toggle(receiver: MessageDeliveryReceiverResult, channel: MESSAGE_CHANNEL) {
  const key = cellKey(receiver, channel)

  expanded.value = expanded.value.includes(key)
    ? expanded.value.filter(item => item !== key)
    : [...expanded.value, key]
}

/** 当前页的行，每格的状态说明、地址和处理方式预先算好 */
const receiverRows = computed<ReceiverRow[]>(() => props.deliveries.rows.value.map((receiver) => {
  const name = nameOf(receiver)

  const cells = channels.value.map<ReceiverCell>((channel) => {
    const delivery = receiver.deliveries.find(item => item.channel === channel)

    return {
      channel,
      delivery,
      summary: delivery
        ? summaryOf(delivery)
        : null,
      address: delivery?.addressMask && delivery.addressMask !== name
        ? delivery.addressMask
        : '',
      retryable: canRetry.value && delivery != null && canRetryDelivery(delivery),
      expanded: expanded.value.includes(cellKey(receiver, channel)),
    }
  })

  return {
    receiver,
    name,
    cells,
    opened: cells.filter(cell => cell.expanded && cell.delivery).map(cell => cell.delivery).filter((row): row is MessageDeliveryResult => row != null),
  }
}))
</script>

<template>
  <FormSheet
    :open="props.deliveries.open.value"
    :title="t('page.system.messageRecord.deliveries.title')"
    :description="description"
    width="lg"
    hide-footer
    @update:open="open => !open && props.deliveries.handleCloseSheet()"
  >
    <div class="col h-full min-h-0 gap-tight">
      <!-- 渠道进度：每个渠道一行，点击状态按该渠道和状态筛选 -->
      <div v-if="overview.length > 0" class="col shrink-0 divide-y rounded-md border">
        <div
          v-for="item in overview"
          :key="item.channel"
          :class="cn('row flex-wrap gap-x-base gap-y-1 px-base py-tight', props.deliveries.channel.value === item.channel && 'bg-selection text-selection-foreground')"
        >
          <span class="w-16 shrink-0 text-title-compact">{{ channelDict.label(item.channel) }}</span>
          <div class="row h-1.5 min-w-24 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden="true">
            <span
              v-for="segment in item.segments"
              :key="segment.status"
              :class="cn('h-full', STATUS_DOT_CLASS[segment.status])"
              :style="{ width: `${(segment.count / item.total) * 100}%` }"
            />
          </div>
          <div class="row-inline shrink-0 flex-wrap gap-x-base gap-y-1">
            <PlainButton
              v-for="segment in item.segments"
              :key="segment.status"
              :aria-pressed="isSegmentActive(item.channel, segment.status)"
              :class="cn(
                'row-inline gap-1 rounded-sm text-sm transition-colors hover:text-foreground',
                isSegmentActive(item.channel, segment.status) ? 'font-medium text-foreground underline underline-offset-4' : 'text-muted-foreground',
              )"
              @click="selectSegment(item.channel, segment.status)"
            >
              <span :class="cn('size-2 rounded-full', STATUS_DOT_CLASS[segment.status])" aria-hidden="true" />
              {{ deliveryStatusDict.label(segment.status) }}
              <span>{{ segment.count }}</span>
            </PlainButton>
          </div>
          <span class="w-24 shrink-0 text-right text-description-muted">
            {{ t('page.system.messageRecord.deliveries.succeeded', { done: item.succeeded, total: item.total }) }}
          </span>
        </div>
      </div>

      <!-- 筛选：搜索接收人、渠道、状态、只看异常 -->
      <div class="row shrink-0 flex-wrap gap-tight">
        <InputGroup class="min-w-60 flex-1">
          <InputGroupLabel>{{ t('page.system.messageRecord.deliveries.receiver') }}</InputGroupLabel>
          <InputGroupTextInput
            :model-value="props.deliveries.keyword.value"
            :placeholder="t('page.system.messageRecord.deliveries.keyword')"
            :aria-label="t('page.system.messageRecord.deliveries.receiver')"
            @update:model-value="(v) => props.deliveries.setKeyword(String(v ?? ''))"
          />
        </InputGroup>
        <InputGroup class="w-48 shrink-0">
          <InputGroupLabel>{{ t('page.system.messageRecord.deliveries.channel') }}</InputGroupLabel>
          <InputGroupSelect
            :model-value="props.deliveries.channel.value"
            :options="channelOptions"
            :aria-label="t('page.system.messageRecord.deliveries.channel')"
            :placeholder="t('fields.selectPlaceholder', { label: t('page.system.messageRecord.deliveries.channel') })"
            @update:model-value="changeChannel"
          />
        </InputGroup>
        <InputGroup class="w-56 shrink-0">
          <InputGroupLabel>{{ t('page.system.messageRecord.deliveries.status') }}</InputGroupLabel>
          <InputGroupSelect
            :model-value="props.deliveries.status.value"
            :options="statusOptions"
            :aria-label="t('page.system.messageRecord.deliveries.status')"
            :placeholder="t('fields.selectPlaceholder', { label: t('page.system.messageRecord.deliveries.status') })"
            @update:model-value="changeStatus"
          />
        </InputGroup>
        <LabeledCheckbox
          :title="t('page.system.messageRecord.deliveries.abnormalHint')"
          :label="t('page.system.messageRecord.deliveries.abnormal')"
          :model-value="props.deliveries.abnormal.value"
          @update:model-value="(v) => props.deliveries.setAbnormal(v)"
        />
        <Tooltip>
          <TooltipTrigger as-child>
            <ActionIconButton
              :label="t('common.refresh')"
              :tooltip="false"
              :tight="false"
              variant="ghost"
              :loading="props.deliveries.loading.value"
              @click="props.deliveries.refresh()"
            >
              <RefreshCw aria-hidden="true" />
            </ActionIconButton>
          </TooltipTrigger>
          <TooltipContent>{{ t('common.refresh') }}</TooltipContent>
        </Tooltip>
      </div>

      <!-- 接收人列表：每人一行，每个渠道一格 -->
      <div class="col min-h-0 flex-1 overflow-hidden rounded-md border">
        <div
          class="grid shrink-0 gap-base border-b bg-muted/50 px-base py-tight text-label-muted"
          :style="{ gridTemplateColumns: gridColumns }"
        >
          <span>{{ t('page.system.messageRecord.deliveries.receiver') }}</span>
          <span v-for="channel in channels" :key="channel" class="px-tight">{{ channelDict.label(channel) }}</span>
          <span v-if="channels.length === 0" />
        </div>

        <LoadingState v-if="props.deliveries.rows.value.length === 0 && props.deliveries.loading.value" :rows="6" class="flex-1 py-base" />
        <p v-else-if="props.deliveries.rows.value.length === 0" class="flex-1 state-empty-muted">
          {{ filtered ? t('page.system.messageRecord.deliveries.noMatch') : t('page.system.messageRecord.deliveries.empty') }}
        </p>

        <ul v-else class="scroll-y-fill divide-y">
          <li v-for="row in receiverRows" :key="row.receiver.receiverKey">
            <div class="grid items-center gap-base px-base py-tight" :style="{ gridTemplateColumns: gridColumns }">
              <div class="row min-w-0 gap-tight">
                <span class="truncate text-sm font-medium">{{ row.name }}</span>
                <span v-if="row.receiver.account" class="truncate text-description-muted">{{ row.receiver.account }}</span>
              </div>

              <div v-for="cell in row.cells" :key="cell.channel" class="min-w-0">
                <div v-if="cell.delivery" class="row min-w-0 gap-1">
                  <PlainButton
                    :class="cn(
                      'row h-control min-w-0 flex-1 gap-tight rounded-md px-tight text-left transition-colors',
                      cell.expanded ? 'bg-selection text-selection-foreground' : 'hover:bg-accent',
                    )"
                    :aria-expanded="cell.expanded"
                    :aria-label="`${row.name} ${channelDict.label(cell.channel)} ${cell.expanded ? t('page.system.messageRecord.deliveries.collapse') : t('page.system.messageRecord.deliveries.expand')}`"
                    :title="joinDisplayParts([cell.summary?.title, cell.address])"
                    @click="toggle(row.receiver, cell.channel)"
                  >
                    <MessageStatusBadge
                      class="shrink-0"
                      :label="deliveryStatusDict.label(cell.delivery.status)"
                      :badge-class="deliveryStatusDict.colorClass(cell.delivery.status)"
                    />
                    <span
                      v-if="cell.summary"
                      :class="cn('min-w-0 truncate text-sm', cell.summary.danger ? 'text-destructive' : 'text-muted-foreground')"
                    >
                      {{ cell.summary.text }}
                    </span>
                    <span v-if="cell.address" class="min-w-0 truncate font-mono text-description-muted">{{ cell.address }}</span>
                    <ChevronDown :class="cn('ml-auto size-3.5 shrink-0 text-muted-foreground transition-transform', cell.expanded && 'rotate-180')" aria-hidden="true" />
                  </PlainButton>
                  <ActionIconButton
                    v-if="cell.retryable"
                    :label="t('common.retry')"
                    variant="ghost"
                    @click="props.deliveries.retry.handleOpenDialog(cell.delivery)"
                  >
                    <RotateCcw class="size-4" aria-hidden="true" />
                  </ActionIconButton>
                </div>
                <span v-else class="row h-control px-tight text-description-muted" :title="t('page.system.messageRecord.deliveries.notSent')">—</span>
              </div>
              <span v-if="channels.length === 0" />
            </div>

            <!-- 展开的渠道明细，直接铺在行下方 -->
            <div v-if="row.opened.length > 0" class="col divide-y border-t bg-muted/30">
              <MessageDeliveryPanel
                v-for="item in row.opened"
                :key="item.id"
                :item="item"
                :channel-label="channelDict.label(item.channel)"
                :retryable="canRetry && canRetryDelivery(item)"
                :address-viewable="canViewAddress"
                :full-address="props.deliveries.fullAddresses.get(item.id)"
                :address-loading="props.deliveries.addressLoadingId.value === item.id"
                :aria-label="`${row.name} ${channelDict.label(item.channel)}`"
                @retry="props.deliveries.retry.handleOpenDialog"
                @toggle-address="props.deliveries.toggleAddress"
                @collapse="toggle(row.receiver, item.channel)"
              />
            </div>
          </li>
        </ul>
      </div>

      <AsidePagination
        class="shrink-0"
        align="end"
        :page-state="props.deliveries.pageState.value"
        :loading="props.deliveries.loading.value"
        @page-change="props.deliveries.handlePageChange"
        @page-size-change="props.deliveries.handlePageSizeChange"
      >
        <template #before-page-size="{ pageState }">
          <span class="shrink-0">{{ t('page.system.messageRecord.deliveries.count', { count: pageState.total }) }}</span>
        </template>
      </AsidePagination>
    </div>

    <ConfirmDialog :ctx="props.deliveries.retry.dialog" :title="t('common.retry')" :destructive="false" />
  </FormSheet>
</template>
