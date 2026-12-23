<script setup lang="ts">
import type { MonitorInstanceResult } from '@panova/framework/service/api'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatBytes, formatCount } from '../shared'

// JVM 线程、类加载、GC 和堆外内存
defineOptions({ name: 'MonitorJvmCard' })

const props = defineProps<{
  /** 当前展示的实例 */
  instance: MonitorInstanceResult
}>()

const { t } = useI18n()

/** JVM 指标 */
const stats = computed(() => {
  const { jvm, memory } = props.instance

  return [
    {
      key: 'daemon',
      label: t('page.system.monitor.threadsDaemon'),
      value: formatCount(jvm.threadsDaemon),
    },
    {
      key: 'classes',
      label: t('page.system.monitor.classesLoaded'),
      value: formatCount(jvm.classesLoaded),
    },
    {
      key: 'gcCount',
      label: t('page.system.monitor.gcCount'),
      value: formatCount(jvm.gcCount),
    },
    {
      key: 'gcMax',
      label: t('page.system.monitor.gcMaxPauseMs'),
      value: formatCount(jvm.gcMaxPauseMs),
    },
    {
      key: 'nonHeap',
      label: t('page.system.monitor.nonHeap'),
      value: formatBytes(memory.nonHeapUsed),
    },
    {
      key: 'direct',
      label: t('page.system.monitor.direct'),
      value: formatBytes(memory.directUsed),
    },
  ]
})
</script>

<template>
  <section class="display-card gap-base">
    <div class="flex items-baseline justify-between gap-tight">
      <h2 class="text-title">
        {{ t('page.system.monitor.jvm') }}
      </h2>
      <span class="text-caption-muted">
        {{ t('page.system.monitor.threads') }}
        <strong class="text-base font-bold text-foreground">{{ formatCount(props.instance.jvm.threadsLive) }}</strong>
        / {{ t('page.system.monitor.threadsPeak', { value: formatCount(props.instance.jvm.threadsPeak) }) }}
      </span>
    </div>
    <div class="grid grid-cols-3 gap-base">
      <div v-for="stat in stats" :key="stat.key" class="col min-w-0">
        <span class="text-caption-muted">{{ stat.label }}</span>
        <strong class="text-sm font-semibold wrap-anywhere">{{ stat.value }}</strong>
      </div>
    </div>
  </section>
</template>
