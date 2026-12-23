<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { MonitorSeverity } from '../shared'
import { CircleCheck, CircleX, TriangleExclamationPoint } from '@lucide/vue'
import { cn } from '@panova/ui/lib/cn'
import { useI18n } from 'vue-i18n'

// 严重程度图标，读屏时朗读对应文字
defineOptions({ name: 'MonitorSeverityIcon' })

const props = defineProps<{
  /** 严重程度 */
  severity: MonitorSeverity
  /** 决定尺寸的样式类 */
  class?: HTMLAttributes['class']
}>()

const { t } = useI18n()

/** 各严重程度的图标和颜色 */
const SEVERITY_VIEWS = Object.freeze({
  ok: { icon: CircleCheck, colorClass: 'text-success' },
  warn: { icon: TriangleExclamationPoint, colorClass: 'text-warning' },
  bad: { icon: CircleX, colorClass: 'text-destructive' },
})
</script>

<template>
  <component
    :is="SEVERITY_VIEWS[props.severity].icon"
    :class="cn('shrink-0', SEVERITY_VIEWS[props.severity].colorClass, props.class)"
    role="img"
    :aria-label="t(`page.system.monitor.severity.${props.severity}`)"
  />
</template>
