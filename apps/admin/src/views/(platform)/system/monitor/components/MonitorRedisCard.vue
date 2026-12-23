<script setup lang="ts">
import type { MonitorRedisResult } from '@panova/framework/service/api'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatBytes, formatCount, formatRatio, ratioToPercent } from '../shared'
import MonitorRing from './MonitorRing.vue'

// 各实例共用的 Redis 状态
defineOptions({ name: 'MonitorRedisCard' })

const props = defineProps<{
  /** Redis 状态 */
  redis: MonitorRedisResult
}>()

const { t } = useI18n()

/** Redis 指标 */
const stats = computed(() => [
  {
    key: 'memory',
    label: t('page.system.monitor.redisMemory'),
    value: formatBytes(props.redis.usedMemoryBytes),
  },
  {
    key: 'keys',
    label: t('page.system.monitor.redisKeys'),
    value: formatCount(props.redis.keyCount),
  },
  {
    key: 'clients',
    label: t('page.system.monitor.redisClients'),
    value: formatCount(props.redis.connectedClients),
  },
])
</script>

<template>
  <section class="display-card gap-base">
    <div class="flex items-baseline justify-between gap-tight">
      <h2 class="text-title">
        {{ t('page.system.monitor.redis') }}
      </h2>
      <span class="truncate text-caption-muted">
        {{ t('page.system.monitor.redisShared', { version: props.redis.version }) }}
      </span>
    </div>
    <div class="row gap-base">
      <MonitorRing class="size-16" :percent="ratioToPercent(props.redis.hitRate) ?? 0">
        <span class="col items-center">
          <strong class="text-sm font-bold">{{ formatRatio(props.redis.hitRate) }}</strong>
          <span class="text-caption-muted">{{ t('page.system.monitor.redisHitRate') }}</span>
        </span>
      </MonitorRing>
      <dl class="col min-w-0 flex-1 gap-1">
        <div v-for="stat in stats" :key="stat.key" class="row-between gap-tight text-sm">
          <dt class="text-description-muted">
            {{ stat.label }}
          </dt>
          <dd class="font-semibold">
            {{ stat.value }}
          </dd>
        </div>
      </dl>
    </div>
  </section>
</template>
