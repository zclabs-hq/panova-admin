<script setup lang="ts">
import type { OperationLogSheetContext } from '../composables/useOperationLogSheet'
import type { OperationLogQueries } from '../definition'
import { ArrowUpRight } from '@lucide/vue'
import { LoadingState } from '@panova/framework/components/feedback'
import { FormSheet } from '@panova/framework/components/form'
import { LOG_RANGE_MAX_DAYS } from '@panova/framework/constants'
import { formatDateTime } from '@panova/framework/lib/dayjs'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { Button } from '@panova/ui/components/ui/button'
import { EMPTY_VALUE_PLACEHOLDER, toDisplayText } from '@panova/utils/display'
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useOperationDateGroups } from '../composables/useOperationDateGroups'
import { useOperationTimeline } from '../composables/useOperationTimeline'
import { OPERATION_LOG_MINUTE_FORMAT } from '../shared/timeline'
import OperationEntry from './OperationEntry.vue'
import OperationLoadFailure from './OperationLoadFailure.vue'
import OperationLogFilters from './OperationLogFilters.vue'

// 单据的快速操作记录：顶部是创建和最后修改，下面按类型筛选、按日期分组的时间线，固定查默认时间范围；标题栏进入完整日志
defineOptions({ name: 'OperationLogSheet' })

const props = defineProps<{
  /** 列表页创建的抽屉状态 */
  ctx: OperationLogSheetContext
  /** 页面 `operation-log.ts` 的声明 */
  definition: OperationLogQueries
}>()

const { t } = useI18n()

/** 抽屉开关，关闭时交给抽屉状态处理 */
const sheetOpen = computed({
  get: () => props.ctx.open.value,
  set: (value) => {
    if (!value)
      props.ctx.close()
  },
})

/** 当前单据的时间线，抽屉打开时才读取 */
const timeline = useOperationTimeline({
  queries: props.definition,
  id: () => props.ctx.target.value?.id ?? null,
  enabled: () => props.ctx.open.value,
})

/** 按日期分组的操作 */
const groups = useOperationDateGroups(timeline.items)

/** 顶部的创建和最后修改；列表行没有带上时不显示 */
const auditRows = computed(() => {
  const audit = props.ctx.target.value?.audit

  if (!audit)
    return []
  return [
    {
      key: 'created',
      label: t('page.operationLog.created'),
      value: auditText(audit.createdByName, audit.createdAt),
    },
    {
      key: 'updated',
      label: t('page.operationLog.lastUpdated'),
      value: auditText(audit.updatedByName, audit.updatedAt),
    },
  ]
})

/**
 * 操作人和时间拼成一行，都缺时显示占位
 *
 * @param name 操作人
 * @param time 操作时间
 * @returns 展示文本
 */
function auditText(name: Nullable<string> | undefined, time: Nullable<string> | undefined): string {
  if (!name && !time)
    return EMPTY_VALUE_PLACEHOLDER
  return time
    ? `${toDisplayText(name)} · ${formatDateTime(time, OPERATION_LOG_MINUTE_FORMAT)}`
    : toDisplayText(name)
}

// 换单据时恢复默认筛选，不沿用上一张单据的条件
watch(() => props.ctx.target.value?.id, () => timeline.reset())

// 同一张单据重新打开时，默认范围要包含上次打开之后的操作
watch(() => props.ctx.open.value, (open) => {
  if (open)
    timeline.refreshRange()
})
</script>

<template>
  <FormSheet
    v-model:open="sheetOpen"
    :title="t('page.operationLog.sheetTitle')"
    :description="props.ctx.target.value?.title ?? ''"
    inline-description
    width="sm"
    content-class="col overflow-hidden p-0"
    hide-footer
  >
    <template v-if="props.ctx.hasFullPage" #header-actions>
      <Button variant="ghost" size="sm" class="text-primary hover:text-primary" @click="props.ctx.openFullPage()">
        {{ t('page.operationLog.fullLog') }}
        <ArrowUpRight class="size-3.5" aria-hidden="true" />
      </Button>
    </template>

    <!-- 固定区：创建和最后修改、类型筛选 -->
    <div class="col shrink-0 gap-base px-base pt-base">
      <dl v-if="auditRows.length" class="grid grid-cols-2 divide-x divide-border/60 rounded-md surface-muted divider-soft">
        <div v-for="row in auditRows" :key="row.key" class="col min-w-0 px-base py-tight">
          <dt class="text-caption-muted">
            {{ row.label }}
          </dt>
          <dd class="truncate text-sm text-foreground" :title="row.value">
            {{ row.value }}
          </dd>
        </div>
      </dl>
      <OperationLogFilters :timeline="timeline" />
    </div>

    <!-- 滚动区：读取中、失败、空和按日期分组的时间线 -->
    <div class="scroll-y-fill px-base pb-base">
      <LoadingState v-if="timeline.query.isPending.value && timeline.query.isFetching.value" :rows="8" class="pt-base" />
      <OperationLoadFailure
        v-else-if="timeline.query.isError.value"
        :error="timeline.query.error.value"
        class="pt-base"
        @retry="timeline.query.refetch()"
      />
      <p v-else-if="!timeline.items.value.length" class="pt-base text-description-muted">
        {{ t('page.log.operation.empty') }}
      </p>
      <template v-else>
        <section v-for="group in groups" :key="group.date">
          <h3 class="flex items-baseline gap-tight pt-base pb-tight text-xs font-semibold">
            {{ group.date }}
            <span class="font-normal text-muted-foreground">{{ group.weekday }}</span>
          </h3>
          <ol class="-mx-tight col">
            <OperationEntry
              v-for="(item, index) in group.items"
              :key="item.id"
              :item="item"
              :fields="props.definition.fields"
              :last="index === group.items.length - 1"
              :can-open-full="props.ctx.hasFullPage"
              @open-full="props.ctx.openFullPage(item.id)"
            />
          </ol>
        </section>

        <!-- 还有下一页时加载更多，全部加载完时说明范围和条数 -->
        <div v-if="timeline.query.hasNextPage.value" class="row-center pt-tight">
          <LoadingButton
            variant="outline"
            size="sm"
            :loading="timeline.query.isFetchingNextPage.value"
            @click="timeline.loadMore()"
          >
            {{ t('page.operationLog.loadMore') }}
          </LoadingButton>
        </div>
        <div v-else class="row gap-base pt-tight text-caption-muted">
          <span class="h-px flex-1 bg-border/60" aria-hidden="true" />
          {{ t('page.operationLog.allShownRecent', { days: LOG_RANGE_MAX_DAYS, count: timeline.total.value }) }}
          <span class="h-px flex-1 bg-border/60" aria-hidden="true" />
        </div>
      </template>
    </div>
  </FormSheet>
</template>
