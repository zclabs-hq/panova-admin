<script setup lang="ts">
import type { OperationHistoryResult } from '@panova/framework/service/api'
import type { OperationLogQueries } from '../definition'
import { ChevronRight, RotateCcwClock } from '@lucide/vue'
import { LoadingState } from '@panova/framework/components/feedback'
import { isAttachmentOperation, OPERATION_TYPE } from '@panova/framework/enums'
import { formatDateTime } from '@panova/framework/lib/dayjs'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { PeekCard } from '@panova/ui/components/ui-ext/peek-card'
import { Button } from '@panova/ui/components/ui/button'
import { cn } from '@panova/ui/lib/cn'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { toDisplayText } from '@panova/utils/display'
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useOperationFieldDisplay } from '../composables/useOperationFieldDisplay'
import { operationLogKeys } from '../composables/utils/operation-log-keys'
import { attachmentFilesOf, isDirectChange, OPERATION_LOG_COLLAPSE_LIMIT, OPERATION_LOG_MINUTE_FORMAT, withoutSystemFields } from '../shared/timeline'
import OperationDirectBadge from './OperationDirectBadge.vue'
import OperationLoadFailure from './OperationLoadFailure.vue'
import OperationTitle from './OperationTitle.vue'
import OperationTypeIcon from './OperationTypeIcon.vue'

/** 悬浮卡上一条操作的一枚标签 */
interface PeekChip {
  /** 列表 key */
  key: string
  /** 字段名或文件名 */
  label: string
  /** 差额或较短的新值；没有时只显示名称 */
  value?: string
  /** 删除的附件，名称加删除线 */
  removed?: boolean
}

// 单据号旁的操作记录悬浮卡：打开时才读取最近几条，每条带修改项或附件标签，底部是创建信息和“查看全部”
defineOptions({ name: 'OperationLogPeek' })

const props = defineProps<{
  /** 页面 `operation-log.ts` 的声明 */
  definition: OperationLogQueries
  /** 单据 ID */
  id: string
  /** 标题旁显示的单据号 */
  no?: Nullable<string>
  /** 创建人姓名，列表行已有时传入 */
  creator?: Nullable<string>
  /** 创建时间，列表行已有时传入 */
  createdAt?: Nullable<string>
}>()

const emit = defineEmits<{
  /** 用户要查看全部操作记录 */
  viewAll: []
}>()

/** 悬浮卡读取的条数 */
const RECENT_SIZE = 4

/** 新值不超过该长度时跟在字段名后面，长文本只显示字段名 */
const SHORT_VALUE_LENGTH = 12

const { t } = useI18n()

/** 字段名称和取值的展示转换 */
const { describe } = useOperationFieldDisplay(() => props.definition.fields)

/** 悬浮卡开关 */
const { state: open, setFalse: closeCard } = useBoolean()

/** 最近几条操作，打开时读取，不传时间范围时由后端取默认范围 */
const query = useQuery({
  queryKey: computed(() => operationLogKeys.recent(props.definition, props.id)),
  enabled: open,
  // 单据随时会有新操作，每次打开都重新读取；读到之前先显示上次的结果
  staleTime: 0,
  queryFn: ({ signal }) => props.definition.fetch(props.id, { pageNo: 1, pageSize: RECENT_SIZE }, { signal }),
})

/** 最近的操作，已去掉系统写入的字段 */
const items = computed(() => (query.data.value?.data ?? []).map(withoutSystemFields))

/** 默认时间范围内的总条数 */
const total = computed(() => query.data.value?.total ?? 0)

/** 每条操作和它的标签 */
const rows = computed(() => items.value.map(item => ({
  item,
  chips: chipsOf(item),
})))

/**
 * 一条操作的标签：附件类列文件名，修改列字段名和差额，超出条数时补“+N”；创建和删除不列
 *
 * @param item 操作记录
 * @returns 标签
 */
function chipsOf(item: OperationHistoryResult): PeekChip[] {
  // 1. 附件类列文件名，删除的附件加删除线
  if (isAttachmentOperation(item.operationType)) {
    const files = attachmentFilesOf(item)

    const removed = item.operationType === OPERATION_TYPE.FILE_REMOVE

    return withMore(
      files.slice(0, OPERATION_LOG_COLLAPSE_LIMIT).map((file, index) => ({ key: `${file.id}-${index}`, label: file.name, removed })),
      files.length,
      count => t('page.operationLog.moreFiles', { count }),
    )
  }
  if (item.operationType !== OPERATION_TYPE.UPDATE)
    return []

  // 2. 修改列字段名，数字带差额，短值带新值
  return withMore(
    item.changes.slice(0, OPERATION_LOG_COLLAPSE_LIMIT).map((change) => {
      const view = describe(change)

      return {
        key: view.field,
        label: view.label,
        value: view.delta ?? (view.after.length <= SHORT_VALUE_LENGTH && !view.insertion
          ? view.after
          : undefined),
      }
    }),
    item.changes.length,
    count => t('page.operationLog.moreFields', { count }),
  )
}

/**
 * 超出条数时在末尾补一枚“+N”
 *
 * @param chips 已列出的标签
 * @param size 全部条数
 * @param moreText “+N”文案
 * @returns 标签
 */
function withMore(chips: PeekChip[], size: number, moreText: (count: number) => string): PeekChip[] {
  return size > chips.length
    ? [
        ...chips,
        {
          key: 'more',
          label: moreText(size - chips.length),
        },
      ]
    : chips
}

/**
 * 关闭悬浮卡后打开抽屉
 */
function viewAll() {
  closeCard()
  emit('viewAll')
}
</script>

<template>
  <PeekCard v-model:open="open" side="bottom" align="start" class="w-112 overflow-hidden p-0">
    <template #trigger>
      <ActionIconButton
        :label="t('page.operationLog.recent')"
        :tooltip="false"
        class="text-muted-foreground data-[state=open]:bg-accent data-[state=open]:text-foreground"
      >
        <RotateCcwClock aria-hidden="true" />
      </ActionIconButton>
    </template>

    <div class="col">
      <div class="flex items-baseline gap-tight px-base pt-base pb-tight">
        <span class="text-title-compact">{{ t('page.operationLog.recent') }}</span>
        <span v-if="props.no" class="truncate text-caption-muted">{{ props.no }}</span>
        <span v-if="total" class="ml-auto shrink-0 text-caption-muted">{{ t('page.operationLog.total', { count: total }) }}</span>
      </div>

      <!-- 最近的操作：节点和竖线、描述、时间，下面是修改项或附件标签 -->
      <LoadingState v-if="query.isPending.value" :rows="3" class="px-base pb-base" />
      <OperationLoadFailure
        v-else-if="query.isError.value"
        :error="query.error.value"
        class="px-base pb-base"
        @retry="query.refetch()"
      />
      <p v-else-if="!items.length" class="px-base pb-base text-description-muted">
        {{ t('page.log.operation.empty') }}
      </p>
      <ol v-else class="col px-base pb-tight">
        <li v-for="({ item, chips }, index) in rows" :key="item.id" class="flex items-stretch gap-tight">
          <div class="col items-center pt-tight">
            <OperationTypeIcon :type="item.operationType" :direct="isDirectChange(item)" size="sm" />
            <span v-if="index < items.length - 1" class="mt-1 w-px flex-1 bg-border" aria-hidden="true" />
          </div>
          <div class="col min-w-0 flex-1 gap-1 py-tight">
            <div class="row min-h-6 gap-tight text-sm">
              <OperationTitle :item="item" />
              <OperationDirectBadge v-if="isDirectChange(item)" />
              <time class="ml-auto shrink-0 text-caption-muted" :datetime="item.occurredAt">
                {{ formatDateTime(item.occurredAt, OPERATION_LOG_MINUTE_FORMAT) }}
              </time>
            </div>
            <ul v-if="chips.length" class="row flex-wrap gap-1">
              <li
                v-for="chip in chips"
                :key="chip.key"
                :class="cn(
                  'row-inline h-control-tight max-w-full min-w-0 gap-1 rounded-sm px-1.5 text-caption-muted',
                  chip.key === 'more' ? 'border' : 'bg-muted',
                )"
              >
                <span :class="cn('truncate', chip.removed && 'line-through')" :title="chip.label">{{ chip.label }}</span>
                <span v-if="chip.value" class="shrink-0 text-foreground">{{ chip.value }}</span>
              </li>
            </ul>
          </div>
        </li>
      </ol>

      <div class="row-between gap-base border-t divider-soft bg-muted/40 px-base py-tight">
        <span class="truncate text-caption-muted">
          {{ t('page.operationLog.creator', { name: toDisplayText(props.creator) }) }}<template v-if="props.createdAt"> · {{ formatDateTime(props.createdAt, OPERATION_LOG_MINUTE_FORMAT) }}</template>
        </span>
        <Button variant="link" size="sm" class="h-auto shrink-0 gap-1 p-0 align-baseline text-xs font-normal" @click="viewAll">
          {{ t('page.operationLog.viewAll') }}
          <ChevronRight class="size-3" aria-hidden="true" />
        </Button>
      </div>
    </div>
  </PeekCard>
</template>
