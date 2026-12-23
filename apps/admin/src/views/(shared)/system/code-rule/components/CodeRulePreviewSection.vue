<script setup lang="ts">
import type { CodeRulePreviewResult } from '@panova/framework/service/api'
import { CircleExclamationPoint } from '@lucide/vue'
import { FormSection } from '@panova/framework/components/form'
import { CODE_OVERFLOW_POLICY, CODE_RESET_CYCLE } from '@panova/framework/enums'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 规则预览，点击按钮后用当前表单值生成编号示例，不占号也不影响保存
defineOptions({ name: 'CodeRulePreviewSection' })

const props = defineProps<Props>()

const emit = defineEmits<{
  /** 请求按当前表单值生成预览 */
  preview: []
}>()

interface Props {
  /** 最近一次预览结果，没有预览过为空 */
  result: Nullable<CodeRulePreviewResult>
  /** 预览请求中 */
  pending: boolean
  /** 缺少规则编码时不能预览 */
  disabled: boolean
}

const { t } = useI18n()

/** 预览失败原因，规则不合法或取号失败时有值 */
const errorText = computed(() => props.result?.code
  ? ''
  : (props.result?.errorMessage ?? props.result?.message ?? ''))

/** 周期容量说明，例如「每年重新计数，3 位流水号可发 999 个」 */
const capacityText = computed(() => {
  const capacity = props.result?.capacity

  if (!capacity) {
    return ''
  }

  const max = capacity.maxCount.toLocaleString()

  const base = capacity.resetCycle === CODE_RESET_CYCLE.NONE
    ? t('page.system.codeRule.capacity.none', { length: capacity.sequenceLength, max })
    : t('page.system.codeRule.capacity.reset', {
        cycle: t(`page.system.codeRule.capacity.unit.${capacity.resetCycle}`),
        length: capacity.sequenceLength,
        max,
      })

  return base + (capacity.overflowPolicy === CODE_OVERFLOW_POLICY.EXPAND
    ? t('page.system.codeRule.capacity.expand')
    : t('page.system.codeRule.capacity.reject'))
})
</script>

<template>
  <FormSection :title="t('page.system.codeRule.preview.title')">
    <template #actions>
      <LoadingButton variant="outline" size="sm" :loading="props.pending" :disabled="props.disabled" @click="emit('preview')">
        {{ t('page.system.codeRule.preview.action') }}
      </LoadingButton>
    </template>

    <div class="col gap-tight rounded-lg bg-muted/50 p-base" aria-live="polite" :aria-busy="props.pending">
      <p v-if="props.result?.code" class="min-w-0 font-mono text-lg break-all">
        {{ props.result.code }}
      </p>
      <p v-else-if="!props.result" class="text-description-muted">
        {{ t('page.system.codeRule.preview.waiting') }}
      </p>
      <p v-if="capacityText" class="text-caption-muted">
        {{ capacityText }}
      </p>
    </div>

    <p v-if="errorText" role="alert" class="flex items-start gap-1 text-xs text-destructive">
      <CircleExclamationPoint class="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
      <span>{{ errorText }}</span>
    </p>
  </FormSection>
</template>
