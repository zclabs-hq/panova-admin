<script setup lang="ts">
import type { UseLogDataChangePageReturn } from '../composables/useLogDataChangePage'
import { LoadingState } from '@panova/framework/components/feedback'
import { FormSection, FormSheet } from '@panova/framework/components/form'
import { LogDetailField, LogFieldGrid } from '@panova/framework/components/log'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE } from '@panova/framework/enums'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { isForbiddenError } from '@panova/framework/service/request-error'
import { CopyButton } from '@panova/ui/components/ui-ext/copy-button'
import { toDisplayText } from '@panova/utils/display'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { LogDetailTabs, LogQueryState, LogSourceBadge, LogTraceSummary } from '../../components'
import { toLogQueryView } from '../../shared'
import LogChangeCompare from './LogChangeCompare.vue'

// 展示变更概况、字段对比和追踪来源
defineOptions({ name: 'LogDataChangeSheet' })

const props = defineProps<{
  /** 页面提供的查询状态和交互方法 */
  ctx: UseLogDataChangePageReturn
}>()

const { t } = useI18n()

/** 数据变更类型字典 */
const changeKindDict = useDict(DICT_TYPE.LOG_CHANGE_KIND)

/** 详情查询返回的完整记录 */
const detail = computed(() => props.ctx.inspect.query.data.value)

/** 优先展示完整详情，请求失败时保留列表摘要 */
const row = computed(() => detail.value ?? props.ctx.inspect.row.value)

/** 数据变更详情的加载、失败和权限状态 */
const inspectView = computed(() => toLogQueryView({
  requested: props.ctx.inspect.open.value && !!props.ctx.inspect.row.value,
  fetching: props.ctx.inspect.query.isFetching.value,
  success: props.ctx.inspect.query.isSuccess.value,
  hasData: detail.value != null,
  permissionDenied: isForbiddenError(props.ctx.inspect.query.error.value),
  failed: props.ctx.inspect.query.error.value != null,
}))

/** 关闭抽屉时走统一清理流程，同时取消查询并释放当前记录 */
const sheetOpen = computed({
  /** 读取详情抽屉当前的打开状态 */
  get: () => props.ctx.inspect.open.value,
  /**
   * 接收关闭事件并触发页面的详情清理流程
   * @param value 需要切换到的详情页签名称
   */
  set: (value) => {
    if (!value) {
      props.ctx.inspect.handleCloseSheet()
    }
  },
})
</script>

<template>
  <FormSheet
    v-model:open="sheetOpen"
    :title="t('route.log.dataChange')"
    width="lg"
    hide-footer
  >
    <LoadingState
      v-if="inspectView === 'loading' || (sheetOpen && inspectView === 'idle')"
      kind="form"
      :rows="6"
    />
    <LogQueryState
      v-else-if="!row"
      :kind="inspectView"
      @retry="props.ctx.inspect.refetch()"
    />
    <div
      v-else
      class="col gap-base"
    >
      <p
        v-if="inspectView !== 'ready'"
        class="text-description-muted"
      >
        {{ t('page.log.listSnapshot') }}
      </p>
      <LogQueryState
        v-if="inspectView === 'failed' || inspectView === 'permission-denied'"
        :kind="inspectView"
        @retry="props.ctx.inspect.refetch()"
      />
      <LogTraceSummary
        :trace-id="row.traceId"
        page="data-change"
        :from="props.ctx.appliedRange.value.from"
        :until="props.ctx.appliedRange.value.to"
      />
      <LogDetailTabs :open="sheetOpen" :context="detail?.context">
        <FormSection :title="t('page.log.sections.change')">
          <LogFieldGrid :columns="3">
            <LogDetailField :label="t('page.log.dataChange.tableName')">
              {{ toDisplayText(row.tableName) }}
            </LogDetailField>
            <LogDetailField :label="t('page.log.dataChange.rowId')">
              <span class="row-inline min-w-0 gap-1">
                <span class="min-w-0 font-mono wrap-anywhere">{{ toDisplayText(row.rowId) }}</span>
                <CopyButton v-if="row.rowId" :text="row.rowId" icon-only />
              </span>
            </LogDetailField>
            <LogDetailField :label="t('page.log.changeKind.title')">
              {{ changeKindDict.label(row.changeKind) }}
            </LogDetailField>
            <LogDetailField :label="t('page.log.occurredAt')">
              {{ formatDisplayDateTime(row.occurredAt) }}
            </LogDetailField>
            <LogDetailField :label="t('page.log.actor')">
              {{ toDisplayText(row.actorName || row.actorId) }}
            </LogDetailField>
            <LogDetailField v-if="row.effectiveUserName" :label="t('page.log.effectiveUser')">
              {{ row.effectiveUserName }}
            </LogDetailField>
            <LogDetailField :label="t('page.log.source.title')">
              <LogSourceBadge :source="row.source" />
            </LogDetailField>
          </LogFieldGrid>
        </FormSection>
        <FormSection :title="t('page.log.sections.changes')">
          <LogChangeCompare :changes="detail?.changes ?? row.changes" />
        </FormSection>
      </LogDetailTabs>
    </div>
  </FormSheet>
</template>
