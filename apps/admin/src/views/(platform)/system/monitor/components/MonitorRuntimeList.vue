<script setup lang="ts">
import type { UseMonitorOverviewReturn } from '../composables/useMonitorOverview'
import { useI18n } from 'vue-i18n'

// 当前实例的运行信息
defineOptions({ name: 'MonitorRuntimeList' })

const props = defineProps<{
  /** 概览状态 */
  ctx: UseMonitorOverviewReturn
}>()

const { t } = useI18n()
</script>

<template>
  <section class="col gap-tight">
    <h2 class="text-title-compact">
      {{ t('page.system.monitor.runtime') }}
    </h2>
    <dl class="col gap-1">
      <div v-for="row in props.ctx.runtimeRows.value" :key="row.key" class="row-between gap-tight text-sm">
        <dt class="shrink-0 text-description-muted">
          {{ row.label }}
        </dt>
        <dd class="truncate" :title="row.value">
          {{ row.value }}
        </dd>
      </div>
    </dl>
  </section>
</template>
