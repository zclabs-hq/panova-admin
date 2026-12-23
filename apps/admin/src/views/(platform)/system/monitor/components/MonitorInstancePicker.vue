<script setup lang="ts">
import type { SectionPickerGroup } from '@panova/framework/components/page'
import type { MonitorInstanceResult } from '@panova/framework/service/api'
import type { UseMonitorOverviewReturn } from '../composables/useMonitorOverview'
import { SectionPicker } from '@panova/framework/components/page'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { getInstanceSeverity } from '../shared'
import MonitorSeverityIcon from './MonitorSeverityIcon.vue'

// 窄屏的实例切换：一行按钮显示当前实例，点开列出全部实例
defineOptions({ name: 'MonitorInstancePicker' })

const props = defineProps<{
  /** 概览状态 */
  ctx: UseMonitorOverviewReturn
  /** 当前展示的实例 */
  instance: MonitorInstanceResult
}>()

const { t } = useI18n()

/** 全部实例选项 */
const groups = computed<SectionPickerGroup<string>[]>(() => [
  {
    key: 'instances',
    options: props.ctx.instances.value.map(instance => ({
      key: instance.instanceId,
      label: instance.instanceId,
      value: instance.instanceId,
      current: instance.instanceId === props.instance.instanceId,
      currentKind: 'location',
    })),
  },
])

/**
 * 取实例的严重程度，实例离线后按正常显示
 * @param instanceId 实例标识
 */
function severityOf(instanceId: string) {
  const matched = props.ctx.instances.value.find(instance => instance.instanceId === instanceId)

  return matched
    ? getInstanceSeverity(matched)
    : 'ok'
}
</script>

<template>
  <SectionPicker
    :groups="groups"
    :current="props.instance.instanceId"
    :nav-label="t('page.system.monitor.instance')"
    @select="props.ctx.selectInstance"
  >
    <template #trigger-suffix>
      <MonitorSeverityIcon class="size-3.5" :severity="getInstanceSeverity(props.instance)" />
      <span class="shrink-0 text-caption-muted">
        {{ t('page.system.monitor.instanceCount', { count: props.ctx.instances.value.length }) }}
      </span>
    </template>
    <template #option-suffix="{ option }">
      <MonitorSeverityIcon class="size-3.5" :severity="severityOf(option.value)" />
    </template>
  </SectionPicker>
</template>
