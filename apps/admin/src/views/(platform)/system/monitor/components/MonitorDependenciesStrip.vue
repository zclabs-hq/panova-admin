<script setup lang="ts">
import type {
  MonitorDependenciesResult,
  MonitorDependencyStatus,
  MonitorExternalServiceDependencyResult,
  MonitorRedisResult,
} from '@panova/framework/service/api'
import type { Tone } from '@panova/ui/lib/tone'
import { Database, Layers, Network } from '@lucide/vue'
import { TONE_STYLES } from '@panova/ui/lib/tone'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatBytes, formatCount, formatPercent, ratioToPercent, toMetric } from '../shared'

// 各实例共享的基础服务、外部服务和后台队列
defineOptions({ name: 'MonitorDependenciesStrip' })

const props = defineProps<{
  /** 全系统依赖与队列统计 */
  dependencies: MonitorDependenciesResult
  /** 共用 Redis 的运行指标 */
  redis: MonitorRedisResult
}>()

const { t, te } = useI18n()

/** 服务状态和运行指标分开显示，连接正常时也可能有长查询 */
interface ServiceRow {
  key: string
  label: string
  status: MonitorDependencyStatus
  metrics: { label: string, value: string, warning?: boolean }[]
}

/** 服务探测状态对应的圆点和文字颜色 */
const STATUS_TONE: Readonly<Record<MonitorDependencyStatus, Tone>> = {
  UP: 'success',
  DOWN: 'destructive',
  UNKNOWN: 'muted',
  DISABLED: 'muted',
}

/**
 * 服务名没有译文时显示服务编码，探测详情保留原文
 * @param service 外部服务探测结果
 */
function externalRow(service: MonitorExternalServiceDependencyResult): ServiceRow {
  const key = `page.system.monitor.dependencies.services.${service.code}`

  const metrics: ServiceRow['metrics'] = []

  if (service.detail)
    metrics.push({ label: '', value: service.detail })

  const failures = toMetric(service.failedCount24h)

  if (failures !== null) {
    metrics.push({
      label: t('page.system.monitor.dependencies.failed24h'),
      value: formatCount(failures),
      warning: failures > 0,
    })
  }

  return {
    key: service.code,
    label: te(key)
      ? t(key)
      : service.code,
    status: service.status,
    metrics,
  }
}

/** 扩展服务归入“外部服务” */
const groups = computed(() => {
  const { postgres, jobServer, pdfConversion, extraServices } = props.dependencies

  const hitRate = ratioToPercent(props.redis.hitRate)

  const infrastructure: ServiceRow[] = [
    {
      key: 'postgres',
      label: t('page.system.monitor.dependencies.postgres'),
      status: postgres.status,
      metrics: [
        {
          label: t('page.system.monitor.dependencies.active'),
          value: formatCount(postgres.activeConnections),
        },
        {
          label: t('page.system.monitor.dependencies.longQueries'),
          value: formatCount(postgres.longRunningQueries),
          warning: (toMetric(postgres.longRunningQueries) ?? 0) > 0,
        },
        {
          label: t('page.system.monitor.dependencies.locks'),
          value: formatCount(postgres.blockedLocks),
          warning: (toMetric(postgres.blockedLocks) ?? 0) > 0,
        },
      ],
    },
    {
      key: 'redis',
      label: t('page.system.monitor.redis'),
      status: props.redis.version ? 'UP' : 'UNKNOWN',
      metrics: [
        {
          label: t('page.system.monitor.redisMemory'),
          value: formatBytes(props.redis.usedMemoryBytes),
        },
        {
          label: t('page.system.monitor.redisHitRate'),
          value: hitRate === null
            ? t('page.system.monitor.partRedisEmpty')
            : formatPercent(hitRate),
        },
      ],
    },
  ]

  return [
    {
      key: 'infrastructure',
      label: t('page.system.monitor.dependencies.infrastructure'),
      icon: Database,
      rows: infrastructure,
    },
    {
      key: 'external',
      label: t('page.system.monitor.dependencies.external'),
      icon: Network,
      rows: [jobServer, pdfConversion, ...extraServices].map(externalRow),
    },
  ]
})

/** 消息投递没有“执行中”指标，用“—”表示 */
const queues = computed(() => [
  {
    label: t('page.system.monitor.dependencies.taskQueue'),
    ...props.dependencies.taskQueue,
  },
  {
    label: t('page.system.monitor.dependencies.messageQueue'),
    ...props.dependencies.messageQueue,
    runningCount: null,
  },
])

/** 按服务和队列计数，同一服务有多项异常也只计一次 */
const attentionCount = computed(() => {
  const services = groups.value.flatMap(group => group.rows).filter(service =>
    service.status === 'DOWN' || service.status === 'UNKNOWN' || service.metrics.some(metric => metric.warning),
  )

  return services.length + queues.value.filter(queue => queue.failedLast24h > 0).length
})
</script>

<template>
  <section class="@container display-card gap-base" :aria-label="t('page.system.monitor.dependencies.title')">
    <div class="row-between flex-wrap gap-tight">
      <h2 class="text-title">
        {{ t('page.system.monitor.dependencies.title') }}
      </h2>
      <span v-if="attentionCount" class="text-sm font-medium text-warning">
        {{ t('page.system.monitor.dependencies.attention', { count: attentionCount }) }}
      </span>
    </div>

    <div class="grid min-w-0 gap-base @2xl:grid-cols-[1.25fr_1fr] @2xl:gap-loose @5xl:grid-cols-[1.25fr_1fr_1.3fr]">
      <section
        v-for="(group, index) in groups"
        :key="group.key"
        class="col min-w-0 gap-tight"
        :class="index > 0 && 'border-t pt-base @2xl:border-t-0 @2xl:border-l @2xl:pt-0 @2xl:pl-loose'"
      >
        <h3 class="row gap-tight text-title-compact">
          <component :is="group.icon" class="size-4 text-muted-foreground" aria-hidden="true" />
          {{ group.label }}
        </h3>
        <dl class="col divide-y divide-border/60">
          <div v-for="service in group.rows" :key="service.key" class="row-between min-h-11 flex-wrap gap-x-base gap-y-1 py-1">
            <dt class="row min-w-0 gap-tight text-sm font-medium" :title="t(`page.system.monitor.dependencies.status.${service.status}`)">
              <span class="size-2 shrink-0 rounded-full" :class="TONE_STYLES[STATUS_TONE[service.status]].dot" aria-hidden="true" />
              <span class="wrap-anywhere">{{ service.label }}</span>
              <span :class="service.status === 'UP' ? 'sr-only' : TONE_STYLES[STATUS_TONE[service.status]].text">
                {{ t(`page.system.monitor.dependencies.status.${service.status}`) }}
              </span>
            </dt>
            <dd class="ml-auto row min-w-0 flex-wrap justify-end gap-x-base gap-y-1 text-description-muted">
              <span v-for="metric in service.metrics" :key="metric.label" class="min-w-0 wrap-anywhere">
                {{ metric.label }}
                <strong class="font-semibold" :class="metric.warning ? 'text-warning' : 'text-foreground'">{{ metric.value }}</strong>
              </span>
            </dd>
          </div>
        </dl>
      </section>

      <section class="grid min-w-0 grid-cols-[1.5fr_1fr_1fr_1.65fr] content-start gap-x-tight border-t pt-base text-right text-sm wrap-anywhere @2xl:col-span-2 @5xl:col-span-1 @5xl:border-t-0 @5xl:border-l @5xl:pt-0 @5xl:pl-loose">
        <h3 class="row gap-tight pb-tight text-left text-title-compact">
          <Layers class="hidden size-4 shrink-0 text-muted-foreground @xs:block" aria-hidden="true" />
          {{ t('page.system.monitor.dependencies.queues') }}
        </h3>
        <span class="pb-tight text-description-muted" aria-hidden="true">{{ t('page.system.monitor.dependencies.pending') }}</span>
        <span class="pb-tight text-description-muted" aria-hidden="true">{{ t('page.system.monitor.dependencies.running') }}</span>
        <span class="pb-tight text-description-muted" aria-hidden="true">{{ t('page.system.monitor.dependencies.failed24h') }}</span>
        <dl class="col-span-full grid grid-cols-subgrid divide-y divide-border/60">
          <div v-for="queue in queues" :key="queue.label" class="col-span-full grid min-h-11 grid-cols-subgrid items-center font-semibold">
            <dt class="text-left font-medium">
              {{ queue.label }}
            </dt>
            <dd :class="{ 'text-info': queue.pendingCount > 0 }">
              <span class="sr-only">{{ t('page.system.monitor.dependencies.pending') }}</span>
              {{ formatCount(queue.pendingCount) }}
            </dd>
            <dd :class="{ 'text-muted-foreground': queue.runningCount === null }">
              <span class="sr-only">{{ t('page.system.monitor.dependencies.running') }}</span>
              {{ queue.runningCount === null ? '—' : formatCount(queue.runningCount) }}
            </dd>
            <dd :class="{ 'text-warning': queue.failedLast24h > 0 }">
              <span class="sr-only">{{ t('page.system.monitor.dependencies.failed24h') }}</span>
              {{ formatCount(queue.failedLast24h) }}
            </dd>
          </div>
        </dl>
      </section>
    </div>
  </section>
</template>
