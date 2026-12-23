<script setup lang="ts">
import type { Tone } from '@panova/ui/lib/tone'
import { cn } from '@panova/ui/lib/cn'
import { TONE_STYLES } from '@panova/ui/lib/tone'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatTenantQuota, UNLIMITED_QUOTA } from '../utils/quota-values'

/** 用量条支持的语义色调 */
type MeterTone = Extract<Tone, 'primary' | 'warning' | 'destructive'>

// 一项配额的用量条：有上限时画比例，接近上限变为警告色，超出时变为危险色
defineOptions({ name: 'TenantQuotaMeter' })

const props = withDefaults(defineProps<{
  /** 配额编码 */
  code: string
  /** 已用量 */
  used: number
  /** 生效额度，-1 不限 */
  limit: number
  /** 月度配额的统计月份，容量类为空 */
  period?: string
  /** 隐藏进度条下方的超额文字，由调用方在同行展示 */
  hideExceededHint?: boolean
}>(), {
  hideExceededHint: false,
})

/** 调用方可设置数值文字的样式，进度和超额提示由本组件处理 */
defineSlots<{
  /** 用量与额度摘要 */
  summary?: (props: { limited: boolean, tone: MeterTone }) => unknown
}>()

const { t } = useI18n()

/** 用量达到该比例时显示警告色 */
const WARNING_RATIO = 0.8

/** 是否有上限 */
const limited = computed(() => props.limit !== UNLIMITED_QUOTA)

/** 用量占额度的比例，零额度有用量时按满格 */
const ratio = computed(() => {
  if (!limited.value)
    return 0
  return props.limit === 0
    ? (props.used > 0
        ? 1
        : 0)
    : props.used / props.limit
})

/** 用量状态对应的色调 */
const tone = computed<MeterTone>(() => {
  if (limited.value && props.used > props.limit)
    return 'destructive'
  return ratio.value >= WARNING_RATIO
    ? 'warning'
    : 'primary'
})

/** 摘要文字样式：正常用量沿用次要文字色，接近或超出时突出告警 */
const summaryTextClass = computed(() => tone.value === 'primary'
  ? TONE_STYLES.muted.text
  : TONE_STYLES[tone.value].text)

/** 进度条填充样式 */
const barClass = computed(() => TONE_STYLES[tone.value].dot)
</script>

<template>
  <div class="col gap-1">
    <slot name="summary" :limited="limited" :tone="tone">
      <div class="row-between gap-base text-xs">
        <span :class="summaryTextClass">
          {{ t('tenantQuota.usedOf', { used: formatTenantQuota(t, props.code, props.used), limit: formatTenantQuota(t, props.code, props.limit) }) }}
        </span>
        <span v-if="props.period" class="text-muted-foreground">{{ props.period }}</span>
      </div>
    </slot>
    <div
      v-if="limited && (props.limit > 0 || props.used > 0)"
      role="meter"
      :aria-valuenow="Math.min(Math.max(props.limit, 1), Math.max(0, props.used))"
      :aria-valuetext="t('tenantQuota.usedOf', { used: formatTenantQuota(t, props.code, props.used), limit: formatTenantQuota(t, props.code, props.limit) })"
      :aria-valuemin="0"
      :aria-valuemax="Math.max(props.limit, 1)"
      :aria-label="t('tenantQuota.usage')"
      class="h-1.5 overflow-hidden rounded-full bg-muted"
    >
      <div
        :class="cn('h-full rounded-full transition-[width] motion-reduce:transition-none', barClass)"
        :style="{ width: `${Math.min(100, ratio * 100)}%` }"
      />
    </div>
    <p v-if="!props.hideExceededHint && tone === 'destructive'" class="text-xs text-destructive">
      {{ t('tenantQuota.exceeded') }}
    </p>
  </div>
</template>
