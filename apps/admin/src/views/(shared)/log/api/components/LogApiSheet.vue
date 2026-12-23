<script setup lang="ts">
import type { LogCaptureBodyMeta, LogCapturedBodyView } from '../../shared'
import type { UseLogApiPageReturn } from '../composables/useLogApiPage'
import { LoadingState } from '@panova/framework/components/feedback'
import { FormSection, FormSheet } from '@panova/framework/components/form'
import { LogDetailField, LogFieldGrid } from '@panova/framework/components/log'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, LOG_API_DIRECTION } from '@panova/framework/enums'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { isForbiddenError } from '@panova/framework/service/request-error'
import { CopyButton } from '@panova/ui/components/ui-ext/copy-button'
import { Button } from '@panova/ui/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@panova/ui/components/ui/tabs'
import { EMPTY_VALUE_PLACEHOLDER, toDisplayText } from '@panova/utils/display'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { LogContextView, LogJsonText, LogQueryState, LogResultBadge, LogSourceBadge, LogTraceSummary } from '../../components'
import { capturedBodyNoticeKey, formatLogClient, parseLogCapture, toCapturedBodyView, toLogQueryView } from '../../shared'
import { formatLogJsonDisplay } from '../../shared/parse-json-text'

// 展示请求与响应信息，正文按需单独加载
defineOptions({ name: 'LogApiSheet' })

const props = defineProps<{
  /** 页面提供的查询状态和交互方法 */
  ctx: UseLogApiPageReturn
}>()

const { t } = useI18n()

/** 正文采集状态字典 */
const captureStatusDict = useDict(DICT_TYPE.LOG_CAPTURE_STATUS)

/** 接口日志方向字典 */
const directionDict = useDict(DICT_TYPE.LOG_API_DIRECTION)

/** 详情查询返回的完整记录 */
const detail = computed(() => props.ctx.inspect.query.data.value)

/** 优先展示完整详情，请求失败时保留列表摘要 */
const row = computed(() => detail.value ?? props.ctx.inspect.row.value)

/** 独立正文查询返回的请求与响应内容 */
const body = computed(() => props.ctx.body.query.data.value)

/** 分别读取 request_body / response_body；未知元数据不推断原正文为空 */
const capture = computed(() => parseLogCapture(detail.value?.capture ?? null))

/** 概要查询在详情页的加载、无权限和失败状态 */
const inspectView = computed(() => toLogQueryView({
  requested: props.ctx.inspect.open.value && !!props.ctx.inspect.row.value,
  fetching: props.ctx.inspect.query.isFetching.value,
  success: props.ctx.inspect.query.isSuccess.value,
  hasData: detail.value != null,
  permissionDenied: isForbiddenError(props.ctx.inspect.query.error.value),
  failed: props.ctx.inspect.query.error.value != null,
}))

/** 敏感正文查询的独立展示状态 */
const bodyView = computed(() => toLogQueryView({
  requested: props.ctx.canReadBody.value && props.ctx.sensitivePane.requested.value,
  fetching: props.ctx.body.query.isFetching.value,
  success: props.ctx.body.query.isSuccess.value,
  hasData: body.value != null,
  permissionDenied: !props.ctx.canReadBody.value || isForbiddenError(props.ctx.body.query.error.value),
  failed: props.ctx.body.query.error.value != null,
}))

/** 按采集元数据区分请求正文为空、截断或不可用 */
const requestBodyView = computed(() => toCapturedBodyView(body.value?.requestBody ?? null, capture.value.request))

/** 按采集元数据区分响应正文为空、截断或不可用 */
const responseBodyView = computed(() => toCapturedBodyView(body.value?.responseBody ?? null, capture.value.response))

/** 保留大整数精度的请求正文复制文本 */
const requestBodyCopy = computed(() => formatLogJsonDisplay(requestBodyView.value.text).text)

/** 保留大整数精度的响应正文复制文本 */
const responseBodyCopy = computed(() => formatLogJsonDisplay(responseBodyView.value.text).text)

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

/**
 * 分别展示请求或响应的采集状态，不读取顶层 status
 * @param meta 当前正文采集的状态与字节数信息
 */
function captureLabel(meta: LogCaptureBodyMeta): string {
  if (!meta.available) {
    return t('page.log.capture.unavailable')
  }
  return captureStatusDict.label(meta.status, t('page.log.capture.unknown'))
}

/**
 * 根据正文采集类别生成提示，不为正常完整正文额外提示
 * @param view 已经结合原文与采集状态判定的正文视图
 */
function bodyNotice(view: LogCapturedBodyView): string {
  const key = capturedBodyNoticeKey(view.kind)

  return key.length > 0
    ? t(key)
    : ''
}

/**
 * 仅在确有原文且状态允许时展示正文，避免把不可用元数据当作空正文
 * @param view 已经结合原文与采集状态判定的正文视图
 */
function shouldShowBodyText(view: LogCapturedBodyView): boolean {
  return (view.kind === 'stored' || view.kind === 'truncated' || view.kind === 'unknown') && view.text != null && view.text !== ''
}
</script>

<template>
  <FormSheet
    v-model:open="sheetOpen"
    :title="t('route.log.api')"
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
    <Tabs
      v-else
      :model-value="props.ctx.sensitivePane.pane.value"
      class="col gap-base"
      @update:model-value="props.ctx.selectSensitivePane"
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
      <div class="grid min-w-0 grid-cols-1 gap-tight sm:grid-cols-2">
        <LogTraceSummary
          :trace-id="row.traceId"
          page="api"
          :from="props.ctx.appliedRange.value.from"
          :until="props.ctx.appliedRange.value.to"
        />
        <div class="row-between min-h-control-spacious min-w-0 gap-tight rounded-md bg-muted/40 p-tight">
          <span class="shrink-0 text-caption-muted">{{ t('page.log.apiLogId') }}</span>
          <Button
            v-if="props.ctx.canOpenOperation.value && row.direction === LOG_API_DIRECTION.INBOUND"
            type="button"
            variant="link"
            size="sm"
            class="h-auto min-w-0 truncate p-0 align-baseline font-mono text-xs font-normal"
            :title="`${t('page.log.viewRelatedOperation')}：${row.id}`"
            @click="props.ctx.openRelatedOperation(row.id)"
          >
            {{ row.id }}
          </Button>
          <span v-else class="min-w-0 truncate font-mono text-xs" :title="row.id">{{ row.id }}</span>
        </div>
      </div>
      <TabsList class="tabs-list-compact max-w-full self-start overflow-x-auto">
        <TabsTrigger
          value="summary"
          class="tabs-trigger-compact"
        >
          {{ t('page.log.summary') }}
        </TabsTrigger>
        <TabsTrigger
          value="request"
          class="tabs-trigger-compact"
        >
          {{ t('page.log.sections.requestDetails') }}
        </TabsTrigger>
        <TabsTrigger
          value="sensitive"
          class="tabs-trigger-compact"
        >
          {{ t('page.log.body') }}
        </TabsTrigger>
        <TabsTrigger v-if="detail?.context && detail.context !== '{}'" value="context" class="tabs-trigger-compact">
          {{ t('page.log.context') }}
        </TabsTrigger>
      </TabsList>
      <TabsContent
        value="summary"
        class="mt-0 col gap-loose"
      >
        <FormSection :title="t('page.log.sections.request')">
          <LogFieldGrid :columns="3">
            <LogDetailField :label="t('page.log.actionName')">
              {{ toDisplayText(row.actionName) }}
            </LogDetailField>
            <LogDetailField :label="t('page.log.permissionCodes')" class="lg:col-span-2">
              {{ toDisplayText(row.permissionCodes?.join(', ')) }}
            </LogDetailField>
            <LogDetailField :label="t('page.log.api.route')" class="lg:col-span-2">
              {{ toDisplayText(row.route || row.path) }}
            </LogDetailField>
            <LogDetailField :label="t('page.log.api.method')">
              {{ toDisplayText(row.method) }}
            </LogDetailField>
            <LogDetailField :label="t('page.log.result.title')">
              <LogResultBadge :result="row.result" />
            </LogDetailField>
            <LogDetailField :label="t('page.log.api.httpStatus')">
              {{ toDisplayText(row.httpStatus) }}
            </LogDetailField>
            <LogDetailField :label="t('page.log.durationMs')">
              {{ toDisplayText(row.durationMs) }}
            </LogDetailField>
            <LogDetailField :label="t('page.log.api.startedAt')">
              {{ formatDisplayDateTime(row.startedAt) }}
            </LogDetailField>
            <LogDetailField :label="t('page.log.api.endedAt')">
              {{ formatDisplayDateTime(row.occurredAt) }}
            </LogDetailField>
            <LogDetailField :label="t('page.log.direction.title')">
              {{ directionDict.label(row.direction) }}
            </LogDetailField>
            <LogDetailField v-if="detail?.effectiveUserName" :label="t('page.log.effectiveUser')">
              {{ detail.effectiveUserName }}
            </LogDetailField>
            <LogDetailField :label="t('page.log.client')" class="sm:col-span-2 lg:col-span-3">
              {{ formatLogClient(row.clientIp, row.clientRegion) }}
            </LogDetailField>
          </LogFieldGrid>
        </FormSection>
        <FormSection :title="t('page.log.sections.response')">
          <LogFieldGrid>
            <LogDetailField :label="t('page.log.api.bizCode')">
              {{ toDisplayText(row.bizCode) }}
            </LogDetailField>
            <LogDetailField :label="t('page.log.capture.request')">
              {{ detail ? captureLabel(capture.request) : EMPTY_VALUE_PLACEHOLDER }}
            </LogDetailField>
            <LogDetailField :label="t('page.log.capture.response')">
              {{ detail ? captureLabel(capture.response) : EMPTY_VALUE_PLACEHOLDER }}
            </LogDetailField>
            <LogDetailField :label="t('page.log.source.title')">
              <LogSourceBadge :source="row.source" />
            </LogDetailField>
          </LogFieldGrid>
        </FormSection>
      </TabsContent>
      <TabsContent value="request" class="mt-0 col gap-loose">
        <template v-if="detail">
          <FormSection :title="t('page.log.api.queryParams')">
            <LogJsonText :raw="detail.queryParams" />
          </FormSection>
          <FormSection :title="t('page.log.api.requestHeaders')">
            <LogJsonText :raw="detail.requestHeaders" />
          </FormSection>
          <FormSection :title="t('page.log.api.responseHeaders')">
            <LogJsonText :raw="detail.responseHeaders" />
          </FormSection>
        </template>
        <LogQueryState v-else :kind="inspectView" @retry="props.ctx.inspect.refetch()" />
      </TabsContent>
      <TabsContent
        value="sensitive"
        class="mt-0 col gap-base"
      >
        <LogQueryState
          :kind="bodyView"
          :failed-text="t('page.log.bodyFailed')"
          @retry="props.ctx.body.refetch()"
        />
        <template v-if="bodyView === 'ready' && body">
          <section class="col gap-tight">
            <div class="row-between min-h-control gap-tight">
              <p class="text-sm font-medium">
                {{ t('page.log.api.requestBody') }}
              </p>
              <CopyButton
                v-if="shouldShowBodyText(requestBodyView)"
                :text="requestBodyCopy"
                :label="t('page.log.api.copyRequestBody')"
                icon-only
              />
            </div>
            <p
              v-if="bodyNotice(requestBodyView)"
              class="text-description-muted"
            >
              {{ bodyNotice(requestBodyView) }}
            </p>
            <LogJsonText
              v-if="shouldShowBodyText(requestBodyView)"
              :raw="requestBodyView.text"
            />
          </section>
          <section class="col gap-tight">
            <div class="row-between min-h-control gap-tight">
              <p class="text-sm font-medium">
                {{ t('page.log.api.responseBody') }}
              </p>
              <CopyButton
                v-if="shouldShowBodyText(responseBodyView)"
                :text="responseBodyCopy"
                :label="t('page.log.api.copyResponseBody')"
                icon-only
              />
            </div>
            <p
              v-if="bodyNotice(responseBodyView)"
              class="text-description-muted"
            >
              {{ bodyNotice(responseBodyView) }}
            </p>
            <LogJsonText
              v-if="shouldShowBodyText(responseBodyView)"
              :raw="responseBodyView.text"
            />
          </section>
        </template>
      </TabsContent>
      <TabsContent v-if="detail?.context && detail.context !== '{}'" value="context" class="mt-0">
        <LogContextView :raw="detail.context" />
      </TabsContent>
    </Tabs>
  </FormSheet>
</template>
