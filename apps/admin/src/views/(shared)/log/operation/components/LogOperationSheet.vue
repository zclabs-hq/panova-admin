<script setup lang="ts">
import type { UseLogOperationPageReturn } from '../composables/useLogOperationPage'
import { LoadingState } from '@panova/framework/components/feedback'
import { FormSection, FormSheet } from '@panova/framework/components/form'
import { LogDetailField, LogFieldGrid } from '@panova/framework/components/log'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { isForbiddenError } from '@panova/framework/service/request-error'
import { Button } from '@panova/ui/components/ui/button'
import { toDisplayText } from '@panova/utils/display'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { LogDetailTabs, LogQueryState, LogSourceBadge, LogTraceSummary } from '../../components'
import { toLogQueryView } from '../../shared'

// 展示操作结果、业务对象和关联数据变更入口
defineOptions({ name: 'LogOperationSheet' })

const props = defineProps<{
  /** 页面提供的查询状态和交互方法 */
  ctx: UseLogOperationPageReturn
}>()

const { t } = useI18n()

/** 详情查询返回的完整记录 */
const detail = computed(() => props.ctx.inspect.query.data.value)

/** 优先展示完整详情，请求失败时保留列表摘要 */
const row = computed(() => detail.value ?? props.ctx.inspect.row.value)

/** 操作日志详情的查询与权限展示状态 */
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
   * @param value 需要切换到的操作详情页签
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
    :title="t('route.log.operation')"
    width="md"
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
        page="operation"
        :from="props.ctx.appliedRange.value.from"
        :until="props.ctx.appliedRange.value.to"
      />
      <LogDetailTabs :open="sheetOpen" :context="detail?.context">
        <FormSection :title="t('page.log.sections.operation')">
          <LogFieldGrid>
            <LogDetailField :label="t('page.log.operation.bizId')">
              {{ toDisplayText(row.bizId) }}
            </LogDetailField>
            <LogDetailField :label="t('page.log.operation.bizNo')">
              {{ toDisplayText(row.bizNo) }}
            </LogDetailField>
            <LogDetailField :label="t('page.log.operation.content')" class="sm:col-span-2">
              {{ row.content }}
            </LogDetailField>
            <LogDetailField v-if="row.reason" :label="t('page.log.reason')" class="sm:col-span-2">
              {{ row.reason }}
            </LogDetailField>
            <LogDetailField :label="t('page.log.occurredAt')">
              {{ formatDisplayDateTime(row.occurredAt) }}
            </LogDetailField>
            <LogDetailField :label="t('page.log.actor')">
              {{ toDisplayText(row.actorName || row.actorId) }}
            </LogDetailField>
            <LogDetailField v-if="detail?.effectiveUserName" :label="t('page.log.effectiveUser')">
              {{ detail.effectiveUserName }}
            </LogDetailField>
            <LogDetailField :label="t('page.log.source.title')">
              <LogSourceBadge :source="row.source" />
            </LogDetailField>
            <LogDetailField v-if="row.apiLogId" :label="t('page.log.apiLogId')" class="sm:col-span-2">
              {{ row.apiLogId }}
            </LogDetailField>
          </LogFieldGrid>
        </FormSection>
        <Button
          v-if="row.traceId"
          type="button"
          variant="link"
          size="sm"
          class="h-auto self-start p-0 align-baseline font-normal"
          @click="props.ctx.openRelatedDataChange(row.traceId)"
        >
          {{ t('page.log.viewDataChange') }}
        </Button>
      </LogDetailTabs>
    </div>
  </FormSheet>
</template>
