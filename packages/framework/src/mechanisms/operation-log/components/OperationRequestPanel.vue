<script setup lang="ts">
import type { OperationLogQueries } from '../definition'
import { ChevronDown } from '@lucide/vue'
import { LoadingState } from '@panova/framework/components/feedback'
import { LogFieldGrid } from '@panova/framework/components/log'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE } from '@panova/framework/enums'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { Button } from '@panova/ui/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@panova/ui/components/ui/collapsible'
import { cn } from '@panova/ui/lib/cn'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { EMPTY_VALUE_PLACEHOLDER, formatIpRegion, toDisplayText } from '@panova/utils/display'
import { isPresent } from '@panova/utils/value'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useOperationRequest } from '../composables/useOperationRequest'
import OperationLoadFailure from './OperationLoadFailure.vue'

// 操作所在的接口请求：一行显示方法、接口、状态码和耗时，默认收起，第一次展开时才读取
defineOptions({ name: 'OperationRequestPanel' })

const props = defineProps<{
  /** 页面 `operation-log.ts` 的声明 */
  definition: OperationLogQueries
  /** 单据 ID */
  bizId: string
  /** 操作 ID */
  operationId: string
}>()

const { t } = useI18n()

/** 日志结果字典 */
const resultDict = useDict(DICT_TYPE.LOG_RESULT)

/** 是否已展开 */
const { state: open, setValue: setOpen } = useBoolean()

/** 展开后读取的接口请求 */
const query = useOperationRequest(props.definition, () => props.bizId, () => props.operationId, open)

/** 接口请求；没有接口请求时为 null */
const request = computed(() => query.data.value ?? null)

/** 收起行显示的摘要；接口日志过期或还没读取时为 null */
const summary = computed(() => request.value && !request.value.expired
  ? request.value
  : null)

/** 状态码为 4xx、5xx 时状态点用危险色 */
const failed = computed(() => (summary.value?.httpStatus ?? 0) >= 400)

/** 展开后的键值行，接口日志过期后只保留时间和 IP */
const rows = computed(() => {
  const value = request.value

  if (!value)
    return []

  // 接口日志过期后仍保留的行
  const kept = [
    {
      key: 'time',
      label: t('page.operationLog.request.time'),
      value: formatDisplayDateTime(value.occurredAt),
    },
    {
      key: 'ip',
      label: t('page.operationLog.request.ip'),
      value: toDisplayText(value.clientIp),
    },
    {
      key: 'region',
      label: t('page.operationLog.request.region'),
      value: toDisplayText(formatIpRegion(value.clientRegion)),
    },
  ]

  return value.expired
    ? kept
    : [
        {
          key: 'result',
          label: t('page.operationLog.request.result'),
          value: resultDict.label(value.result),
        },
        ...kept,
      ]
})
</script>

<template>
  <section class="col gap-tight">
    <h3 class="text-title-compact">
      {{ t('page.operationLog.section.request') }}
    </h3>
    <Collapsible :open="open" class="rounded-md border" @update:open="setOpen">
      <CollapsibleTrigger as-child>
        <Button type="button" variant="ghost" class="group h-control-spacious w-full justify-start gap-tight px-base font-normal has-[>svg]:px-base">
          <!-- 读到请求后显示方法、接口、状态码和耗时，之前只显示展开提示 -->
          <template v-if="summary">
            <span class="h-5 rounded-sm bg-muted px-1.5 font-mono text-xs leading-5 font-semibold text-muted-foreground">{{ toDisplayText(summary.method) }}</span>
            <span class="truncate font-mono text-sm">{{ toDisplayText(summary.route) }}</span>
            <span class="ml-auto row shrink-0 gap-base text-caption-muted">
              <span class="row-inline gap-1">
                <span :class="cn('size-1.5 rounded-full', failed ? 'bg-destructive' : 'bg-muted-foreground/60')" aria-hidden="true" />
                {{ toDisplayText(summary.httpStatus) }}
              </span>
              <span>{{ isPresent(summary.durationMs) ? t('page.operationLog.milliseconds', { value: summary.durationMs }) : EMPTY_VALUE_PLACEHOLDER }}</span>
            </span>
          </template>
          <span v-else class="text-description-muted">{{ t('page.operationLog.request.expand') }}</span>
          <ChevronDown :class="cn('size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none', !summary && 'ml-auto')" aria-hidden="true" />
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent class="col gap-tight border-t divider-soft p-base">
        <LoadingState v-if="query.isFetching.value && !query.data.value" kind="form" :rows="3" />
        <OperationLoadFailure v-else-if="query.isError.value" :error="query.error.value" @retry="query.refetch()" />
        <p v-else-if="!request" class="text-description-muted">
          {{ t('page.operationLog.request.none') }}
        </p>
        <template v-else>
          <p v-if="request.expired" class="text-description-muted">
            {{ t('page.operationLog.request.expired') }}
          </p>
          <LogFieldGrid class="lg:grid-cols-4">
            <div v-for="row in rows" :key="row.key" class="col min-w-0 gap-1">
              <dt class="text-caption-muted">
                {{ row.label }}
              </dt>
              <dd class="truncate text-sm" :title="row.value">
                {{ row.value }}
              </dd>
            </div>
          </LogFieldGrid>
        </template>
      </CollapsibleContent>
    </Collapsible>
  </section>
</template>
