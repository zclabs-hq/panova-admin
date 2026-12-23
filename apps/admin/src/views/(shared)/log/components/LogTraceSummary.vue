<script setup lang="ts">
import type { LogPageKind } from '../composables/useLogNavigation'
import { useI18n } from 'vue-i18n'
import LogTraceLink from './LogTraceLink.vue'

// 在日志详情顶部展示追踪标识，并提供同时间范围内的关联跳转
defineOptions({ name: 'LogTraceSummary' })

/** 关联跳转需要当前模块和已提交的查询时间范围 */
const props = defineProps<{
  /** 同一次执行的追踪标识 */
  traceId?: Nullable<string>
  /** 当前所在的日志模块 */
  page: LogPageKind
  /** 查询起始时刻，包含该时刻 */
  from: string
  /** 查询结束时刻，不包含该时刻 */
  until: string
}>()

const { t } = useI18n()
</script>

<template>
  <div class="row-between min-h-control-spacious min-w-0 gap-tight rounded-md bg-muted/40 p-tight">
    <span class="shrink-0 text-caption-muted">{{ t('page.log.traceId') }}</span>
    <LogTraceLink class="min-w-0" :trace-id="props.traceId" :page="props.page" :from="props.from" :until="props.until" />
  </div>
</template>
