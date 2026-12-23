<script setup lang="ts">
import type { UseLogExceptionPageReturn } from '../composables/useLogExceptionPage'
import { LoadingState } from '@panova/framework/components/feedback'
import { FormSection, FormSheet } from '@panova/framework/components/form'
import { LogDetailField, LogFieldGrid } from '@panova/framework/components/log'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE } from '@panova/framework/enums'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { isForbiddenError } from '@panova/framework/service/request-error'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@panova/ui/components/ui/tabs'
import { toDisplayText } from '@panova/utils/display'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { LogContextView, LogQueryState, LogSourceBadge, LogTraceSummary } from '../../components'
import { toLogQueryView } from '../../shared'

// 展示异常消息与定位信息，堆栈展开后按需加载
defineOptions({ name: 'LogExceptionSheet' })

const props = defineProps<{
  /** 页面提供的查询状态和交互方法 */
  ctx: UseLogExceptionPageReturn
}>()

const { t } = useI18n()

/** 异常类型字典 */
const exceptionTypeDict = useDict(DICT_TYPE.LOG_EXCEPTION_TYPE)

/** 详情查询返回的完整记录 */
const detail = computed(() => props.ctx.inspect.query.data.value)

/** 优先展示完整详情，请求失败时保留列表摘要 */
const row = computed(() => detail.value ?? props.ctx.inspect.row.value)

/** 独立堆栈查询返回的异常内容 */
const stack = computed(() => props.ctx.stack.query.data.value)

/** 关闭抽屉时走统一清理流程，同时取消查询并释放当前记录 */
const sheetOpen = computed({
  /** 读取详情抽屉当前的打开状态 */
  get: () => props.ctx.inspect.open.value,
  /**
   * 接收关闭事件并触发页面的详情清理流程
   * @param value 需要切换到的异常详情页签
   */
  set: (value) => {
    if (!value) {
      props.ctx.inspect.handleCloseSheet()
    }
  },
})

/** 异常概要查询的展示状态 */
const inspectView = computed(() => toLogQueryView({
  requested: props.ctx.inspect.open.value && !!props.ctx.inspect.id.value,
  fetching: props.ctx.inspect.query.isFetching.value,
  success: props.ctx.inspect.query.isSuccess.value,
  hasData: detail.value != null,
  permissionDenied: isForbiddenError(props.ctx.inspect.query.error.value),
  failed: props.ctx.inspect.query.error.value != null,
}))

/** 敏感堆栈查询的独立展示状态 */
const stackView = computed(() => toLogQueryView({
  requested: props.ctx.canReadStack.value && props.ctx.sensitivePane.requested.value,
  fetching: props.ctx.stack.query.isFetching.value,
  success: props.ctx.stack.query.isSuccess.value,
  hasData: stack.value != null,
  permissionDenied: !props.ctx.canReadStack.value || isForbiddenError(props.ctx.stack.query.error.value),
  failed: props.ctx.stack.query.error.value != null,
}))
</script>

<template>
  <FormSheet
    v-model:open="sheetOpen"
    :title="t('route.log.exception')"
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
        page="exception"
        :from="props.ctx.appliedRange.value.from"
        :until="props.ctx.appliedRange.value.to"
      />
      <Tabs
        :model-value="props.ctx.sensitivePane.pane.value"
        class="col gap-base"
        @update:model-value="props.ctx.selectSensitivePane"
      >
        <TabsList class="tabs-list-compact self-start">
          <TabsTrigger value="summary" class="tabs-trigger-compact">
            {{ t('page.log.summary') }}
          </TabsTrigger>
          <TabsTrigger value="sensitive" class="tabs-trigger-compact">
            {{ t('page.log.exception.stack') }}
          </TabsTrigger>
          <TabsTrigger v-if="detail?.context && detail.context !== '{}'" value="context" class="tabs-trigger-compact">
            {{ t('page.log.context') }}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="summary" class="mt-0 col gap-loose">
          <FormSection :title="t('page.log.sections.exception')">
            <LogFieldGrid>
              <LogDetailField :label="t('page.log.exception.message')" class="sm:col-span-2">
                <span class="whitespace-pre-wrap">{{ toDisplayText(row.message) }}</span>
              </LogDetailField>
              <LogDetailField :label="t('page.log.exceptionType.title')">
                {{ exceptionTypeDict.label(row.exceptionType) }}
              </LogDetailField>
              <LogDetailField :label="t('page.log.occurredAt')">
                {{ formatDisplayDateTime(row.occurredAt) }}
              </LogDetailField>
              <LogDetailField :label="t('page.log.module')">
                {{ toDisplayText(row.module) }}
              </LogDetailField>
              <LogDetailField :label="t('page.log.errorCode')">
                {{ toDisplayText(row.errorCode) }}
              </LogDetailField>
              <LogDetailField v-if="detail?.effectiveUserName" :label="t('page.log.effectiveUser')">
                {{ detail.effectiveUserName }}
              </LogDetailField>
            </LogFieldGrid>
          </FormSection>

          <FormSection :title="t('page.log.sections.diagnosis')">
            <LogFieldGrid>
              <LogDetailField :label="t('page.log.exception.exceptionClass')" class="sm:col-span-2">
                {{ toDisplayText(row.exceptionClass) }}
              </LogDetailField>
              <LogDetailField :label="t('page.log.exception.rootClass')" class="sm:col-span-2">
                {{ toDisplayText(row.rootClass) }}
              </LogDetailField>
            </LogFieldGrid>
          </FormSection>
          <FormSection :title="t('page.log.sections.tracking')">
            <LogFieldGrid>
              <LogDetailField :label="t('page.log.exception.fingerprint')">
                {{ toDisplayText(row.fingerprint) }}
              </LogDetailField>
              <LogDetailField :label="t('page.log.source.title')">
                <LogSourceBadge :source="row.source" />
              </LogDetailField>
            </LogFieldGrid>
          </FormSection>
        </TabsContent>
        <TabsContent value="sensitive" class="mt-0 col gap-base">
          <LogQueryState
            :kind="stackView"
            :failed-text="t('page.log.stackFailed')"
            @retry="props.ctx.stack.refetch()"
          />
          <pre
            v-if="stackView === 'ready' && stack"
            class="rounded-md bg-muted/40 p-base text-xs wrap-anywhere whitespace-pre-wrap"
          >{{ toDisplayText(stack.stackTrace) }}</pre>
        </TabsContent>
        <TabsContent v-if="detail?.context && detail.context !== '{}'" value="context" class="mt-0">
          <LogContextView :raw="detail.context" />
        </TabsContent>
      </Tabs>
    </div>
  </FormSheet>
</template>
