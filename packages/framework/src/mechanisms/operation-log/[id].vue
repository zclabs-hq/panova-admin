<script setup lang="ts" generic="TDetail">
import type { OperationLogDefinition } from './definition'
import { ArrowLeft, ArrowRight, ChevronDown, ChevronUp, CircleCheck } from '@lucide/vue'
import { LoadingState } from '@panova/framework/components/feedback'
import { LogFieldGrid } from '@panova/framework/components/log'
import { PageMain } from '@panova/framework/components/page'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, isAttachmentOperation, OPERATION_TYPE } from '@panova/framework/enums'
import { formatDateTime, formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { CopyButton } from '@panova/ui/components/ui-ext/copy-button'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { PlainButton } from '@panova/ui/components/ui-ext/plain-button'
import { Label } from '@panova/ui/components/ui/label'
import { Switch } from '@panova/ui/components/ui/switch'
import { cn } from '@panova/ui/lib/cn'
import { BADGE_BASE_CLASS } from '@panova/ui/lib/tone'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { EMPTY_VALUE_PLACEHOLDER, toDisplayText } from '@panova/utils/display'
import { computed, nextTick, proxyRefs, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import OperationAttachmentFiles from './components/OperationAttachmentFiles.vue'
import OperationDirectBadge from './components/OperationDirectBadge.vue'
import OperationLoadFailure from './components/OperationLoadFailure.vue'
import OperationLogFilters from './components/OperationLogFilters.vue'
import OperationRequestPanel from './components/OperationRequestPanel.vue'
import OperationTaskLink from './components/OperationTaskLink.vue'
import OperationTitle from './components/OperationTitle.vue'
import OperationTypeIcon from './components/OperationTypeIcon.vue'
import { useOperationDateGroups } from './composables/useOperationDateGroups'
import { useOperationFieldDisplay } from './composables/useOperationFieldDisplay'
import { useOperationLogPage } from './composables/useOperationLogPage'
import { attachmentFilesOf, isDirectChange, operationSummaryOf, taskIdOf } from './shared/timeline'

// 按列表页面的 operation-log.ts 配置展示单据的完整操作日志：左侧按日期分组的操作列表，右侧所选操作的修改内容、操作信息和接口请求
defineOptions({ name: 'OperationLogPage' })

const props = defineProps<Props>()

interface Props {
  /** 父页面目录下 `operation-log.ts` 的声明 */
  definition: OperationLogDefinition<TDetail>
}

const { t } = useI18n()

/** 日志来源字典 */
const sourceDict = useDict(DICT_TYPE.LOG_SOURCE)

/** 单据、时间线和选中的操作 */
const ctx = proxyRefs(useOperationLogPage(props.definition))

/** 按日期分组的操作 */
const groups = useOperationDateGroups(() => ctx.timeline.items.value)

/** 字段名称和取值的展示转换 */
const { labelOf, describe } = useOperationFieldDisplay(props.definition.fields)

/** 修改内容是否显示原始值 */
const { state: showRaw, setValue: setShowRaw } = useBoolean()

/** 列表每条操作的摘要，按操作 ID 查找 */
const summaries = computed(() => new Map(ctx.timeline.items.value.map(item => [
  item.id,
  operationSummaryOf(item, labelOf, t),
])))

const listRef = useTemplateRef<HTMLElement>('list')

const detailRef = useTemplateRef<HTMLElement>('detail')

/** 当前操作是否为未经系统的直接修改 */
const direct = computed(() => ctx.selected != null && isDirectChange(ctx.selected))

/** 当前操作修改的字段 */
const changeViews = computed(() => ctx.selected?.changes.map(change => describe(change, showRaw.value)) ?? [])

/** 当前操作的附件清单 */
const files = computed(() => ctx.selected && isAttachmentOperation(ctx.selected.operationType)
  ? attachmentFilesOf(ctx.selected)
  : [])

/** 操作信息的键值项；代入时在操作人后列出被代入的成员，日志 ID 可复制 */
const infoRows = computed(() => {
  const item = ctx.selected

  if (!item)
    return []
  return [
    {
      key: 'actor',
      label: t('page.operationLog.info.actor'),
      value: direct.value
        ? EMPTY_VALUE_PLACEHOLDER
        : toDisplayText(item.actorName),
    },
    ...(item.effectiveUserName
      ? [
          {
            key: 'effectiveUser',
            label: t('page.log.effectiveUser'),
            value: item.effectiveUserName,
          },
        ]
      : []),
    {
      key: 'source',
      label: t('page.operationLog.info.source'),
      value: sourceDict.label(item.source),
    },
    {
      key: 'logId',
      label: t('page.operationLog.info.logId'),
      value: item.id,
      copy: true,
    },
  ]
})

// 从抽屉跳来或切换上下条时，选中项可能在可视区外，滚到能看见的位置；右侧换了一条操作，从顶部开始看
watch(() => ctx.selected?.id, async () => {
  await nextTick()
  listRef.value?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest' })
  detailRef.value?.scrollTo({ top: 0 })
})
</script>

<template>
  <PageMain class="gap-base">
    <!-- 标题行：返回按钮、“操作日志”和单据名 -->
    <header class="row min-w-0 gap-tight">
      <ActionIconButton variant="ghost" :tight="false" :label="t('common.goBack')" @click="ctx.close()">
        <ArrowLeft />
      </ActionIconButton>
      <div class="row min-w-0 flex-1 flex-wrap gap-x-base gap-y-1">
        <h1 class="shrink-0 text-title-lg">
          {{ t('page.operationLog.pageHeading') }}
        </h1>
        <p class="min-w-0 truncate text-description-muted" :title="ctx.subtitle">
          {{ ctx.subtitle }}
        </p>
      </div>
    </header>

    <OperationLogFilters :timeline="ctx.timeline" range />

    <section class="grid min-h-0 flex-1 overflow-hidden rounded-lg surface-raised lg:grid-cols-[22rem_minmax(0,1fr)]">
      <!-- 左侧：按日期分组的操作列表，选中项左侧有主色竖条 -->
      <aside ref="list" class="col min-h-0 scroll-pt-control overflow-y-auto border-b lg:border-r lg:border-b-0">
        <LoadingState v-if="ctx.timeline.query.isPending.value && ctx.timeline.query.isFetching.value" :rows="8" class="p-base" />
        <OperationLoadFailure
          v-else-if="ctx.timeline.query.isError.value"
          :error="ctx.timeline.query.error.value"
          class="p-base"
          @retry="ctx.timeline.query.refetch()"
        />
        <p v-else-if="!ctx.timeline.items.value.length" class="p-base text-description-muted">
          {{ t('page.log.operation.empty') }}
        </p>
        <template v-else>
          <div v-for="group in groups" :key="group.date" role="group" :aria-label="group.date">
            <h3 class="sticky top-0 z-10 row h-control gap-tight border-b divider-soft bg-muted px-base text-xs font-semibold">
              {{ group.date }}
              <span class="font-normal text-muted-foreground">{{ group.weekday }}</span>
            </h3>
            <PlainButton
              v-for="item in group.items"
              :key="item.id"
              :aria-current="ctx.selected?.id === item.id ? 'true' : undefined"
              :class="cn(
                'relative flex w-full items-start gap-tight border-b divider-soft p-base text-left transition-colors hover:bg-accent',
                ctx.selected?.id === item.id && 'bg-selection hover:bg-selection',
              )"
              @click="ctx.select(item.id)"
            >
              <span v-if="ctx.selected?.id === item.id" class="absolute inset-y-0 left-0 w-0.5 bg-primary" aria-hidden="true" />
              <OperationTypeIcon :type="item.operationType" :direct="isDirectChange(item)" :active="ctx.selected?.id === item.id" />
              <span class="col min-w-0 flex-1 gap-1">
                <span class="row min-h-7 gap-tight text-sm">
                  <OperationTitle :item="item" />
                  <OperationDirectBadge v-if="isDirectChange(item)" />
                  <time class="ml-auto shrink-0 text-caption-muted" :datetime="item.occurredAt">
                    {{ formatDateTime(item.occurredAt, 'HH:mm') }}
                  </time>
                </span>
                <span v-if="summaries.get(item.id)" class="truncate text-caption-muted">
                  {{ summaries.get(item.id) }}
                </span>
              </span>
            </PlainButton>
          </div>
          <div v-if="ctx.timeline.query.hasNextPage.value" class="row-center p-base">
            <LoadingButton
              variant="outline"
              size="sm"
              :loading="ctx.timeline.query.isFetchingNextPage.value"
              @click="ctx.timeline.loadMore()"
            >
              {{ t('page.operationLog.loadMore') }}
            </LoadingButton>
          </div>
          <p v-else class="p-base text-center text-caption-muted">
            {{ t('page.operationLog.allShown', { count: ctx.timeline.total.value }) }}
          </p>
        </template>
      </aside>

      <!-- 右侧：所选操作的标题、修改内容、操作信息、同一次请求和接口请求 -->
      <article v-if="ctx.selected" class="col min-h-0 overflow-hidden">
        <header class="row flex-wrap gap-x-base gap-y-tight border-b divider-soft p-base">
          <div class="row min-w-0 flex-auto gap-tight">
            <OperationTypeIcon :type="ctx.selected.operationType" :direct="direct" />
            <div class="row min-w-0 flex-wrap gap-x-base gap-y-1">
              <h2 class="row min-w-0 gap-tight text-title">
                <OperationTitle :item="ctx.selected" />
                <OperationDirectBadge v-if="direct" />
              </h2>
              <p class="text-caption-muted">
                <time class="whitespace-nowrap" :datetime="ctx.selected.occurredAt">{{ formatDisplayDateTime(ctx.selected.occurredAt) }}</time>
                · {{ sourceDict.label(ctx.selected.source) }}
              </p>
            </div>
          </div>
          <!-- 位置文字与按钮组隔 tight，上一条、下一条两个图标按钮之间 gap-1 -->
          <div class="ml-auto row shrink-0 gap-tight">
            <span class="text-caption-muted">
              {{ t('page.operationLog.position', { index: ctx.selectedIndex + 1, total: ctx.timeline.total.value }) }}
            </span>
            <div class="row gap-1">
              <ActionIconButton variant="outline" :label="t('page.operationLog.previous')" :disabled="!ctx.hasPrevious" @click="ctx.selectPrevious()">
                <ChevronUp />
              </ActionIconButton>
              <ActionIconButton variant="outline" :label="t('page.operationLog.next')" :disabled="!ctx.hasNext" @click="ctx.selectNext()">
                <ChevronDown />
              </ActionIconButton>
            </div>
            <CopyButton
              :text="ctx.selectedLink"
              :label="t('page.operationLog.copyLink')"
              icon-only
              variant="outline"
              size="icon-sm"
              class="size-control-tight"
            />
          </div>
        </header>

        <div ref="detail" class="col scroll-y-fill px-base">
          <p v-if="direct" class="border-b divider-soft py-base text-description-muted">
            {{ t('page.operationLog.directNote') }}
          </p>

          <!-- 修改内容：字段表格，附件类为文件清单 -->
          <section class="col gap-tight border-b divider-soft py-base">
            <div class="row gap-tight">
              <h3 class="text-title-compact">
                {{ t('page.operationLog.section.changes') }}
              </h3>
              <span v-if="changeViews.length" class="text-caption-muted">
                {{ t('page.operationLog.fieldCount', { count: changeViews.length }) }}
              </span>
              <div v-if="changeViews.length" class="ml-auto row gap-tight">
                <Label for="operation-log-show-raw" class="text-xs font-normal text-muted-foreground">
                  {{ t('page.operationLog.showRaw') }}
                </Label>
                <Switch id="operation-log-show-raw" :model-value="showRaw" @update:model-value="setShowRaw" />
              </div>
            </div>
            <div v-if="changeViews.length" role="table" :aria-label="t('page.operationLog.section.changes')" class="overflow-hidden rounded-md border text-sm">
              <div role="row" class="grid grid-cols-[6rem_minmax(0,1fr)_1rem_minmax(0,1fr)] items-center gap-x-base border-b bg-muted/40 px-base py-tight text-caption-muted">
                <span role="columnheader">{{ t('page.operationLog.table.field') }}</span>
                <span role="columnheader">{{ t('page.operationLog.table.before') }}</span>
                <span role="columnheader" />
                <span role="columnheader">{{ t('page.operationLog.table.after') }}</span>
              </div>
              <div
                v-for="view in changeViews"
                :key="view.field"
                role="row"
                class="grid grid-cols-[6rem_minmax(0,1fr)_1rem_minmax(0,1fr)] items-center gap-x-base border-t divider-soft px-base py-tight first-of-type:border-t-0"
              >
                <span role="cell" class="text-muted-foreground">{{ view.label }}</span>
                <span role="cell" class="break-words text-muted-foreground">{{ view.before }}</span>
                <ArrowRight class="size-3.5 text-muted-foreground" aria-hidden="true" />
                <span role="cell" class="row min-w-0 flex-wrap gap-tight">
                  <span v-if="view.insertion" class="break-words whitespace-pre-wrap">{{ view.insertion.prefix }}<mark class="rounded-sm bg-primary/10 text-primary">{{ view.insertion.inserted }}</mark>{{ view.insertion.suffix }}</span>
                  <span v-else class="break-words">{{ view.after }}</span>
                  <span v-if="view.delta" :class="cn(BADGE_BASE_CLASS, 'rounded-full bg-muted text-muted-foreground')">{{ view.delta }}</span>
                </span>
              </div>
            </div>
            <OperationAttachmentFiles
              v-else-if="files.length"
              :files="files"
              :removed="ctx.selected.operationType === OPERATION_TYPE.FILE_REMOVE"
            />
            <p v-else class="text-description-muted">
              {{ t('page.operationLog.noChanges') }}
            </p>
          </section>

          <!-- 操作信息：三列键值，原因单独占一行 -->
          <section class="col gap-base border-b divider-soft py-base">
            <h3 class="text-title-compact">
              {{ t('page.operationLog.section.info') }}
            </h3>
            <LogFieldGrid :columns="3">
              <div v-for="row in infoRows" :key="row.key" class="col min-w-0 gap-1">
                <dt class="text-caption-muted">
                  {{ row.label }}
                </dt>
                <dd class="row min-w-0 gap-1 text-sm">
                  <span :class="cn('truncate', row.copy && 'font-mono text-xs')" :title="row.value">{{ row.value }}</span>
                  <CopyButton
                    v-if="row.copy"
                    :text="row.value"
                    :label="t('page.operationLog.copyValue', { label: row.label })"
                    icon-only
                    size="icon-sm"
                    class="size-control-tight text-muted-foreground"
                  />
                </dd>
              </div>
              <div v-if="taskIdOf(ctx.selected)" class="col min-w-0 gap-1">
                <dt class="text-caption-muted">
                  {{ t('page.operationLog.info.task') }}
                </dt>
                <dd class="row min-w-0 gap-1 text-sm">
                  <OperationTaskLink :item="ctx.selected" />
                </dd>
              </div>
              <div v-if="ctx.selected.reason" class="col-span-full col min-w-0 gap-1">
                <dt class="text-caption-muted">
                  {{ t('page.operationLog.info.reason') }}
                </dt>
                <dd class="text-sm break-words whitespace-pre-wrap">
                  {{ ctx.selected.reason }}
                </dd>
              </div>
            </LogFieldGrid>
          </section>

          <!-- 同一次请求：其他数据的变更行数；直接修改没有请求，不显示 -->
          <section v-if="!direct" class="col gap-tight border-b divider-soft py-base">
            <h3 class="text-title-compact">
              {{ t('page.operationLog.section.related') }}
            </h3>
            <dl v-if="ctx.selected.relatedChanges.length" class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-base gap-y-tight text-sm">
              <template v-for="related in ctx.selected.relatedChanges" :key="related.tableName">
                <dt class="font-mono text-muted-foreground">
                  {{ related.tableName }}
                </dt>
                <dd>{{ t('page.operationLog.relatedRows', { count: related.rowCount }) }}</dd>
              </template>
            </dl>
            <p v-else class="row gap-tight text-description-muted">
              <CircleCheck class="size-4 shrink-0" aria-hidden="true" />
              {{ t('page.operationLog.relatedNone') }}
            </p>
          </section>

          <OperationRequestPanel
            v-if="!direct"
            :key="ctx.selected.id"
            class="py-base"
            :definition="props.definition"
            :biz-id="ctx.id"
            :operation-id="ctx.selected.id"
          />
        </div>
      </article>
    </section>
  </PageMain>
</template>
