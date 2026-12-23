<script setup lang="ts">
import type { DashboardWidgetDefinition, DashboardWidgetSpan } from '@panova/framework/plugin'
import type { HTMLAttributes } from 'vue'
import { Minus, Plus } from '@lucide/vue'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { cn } from '@panova/ui/lib/cn'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { canExpandWidgetSpan, canShrinkWidgetSpan } from '../shared'

// 卡片宽度步进器：在卡片允许的档位之间缩小或放大一档
defineOptions({ name: 'DashboardSpanStepper' })

const props = defineProps<Props>()

const emit = defineEmits<{
  /** 缩小或放大一档 */
  step: [direction: 'shrink' | 'expand']
}>()

interface Props {
  /** 当前 12 栏宽度档位 */
  span: DashboardWidgetSpan
  /** 卡片定义，提供允许的宽度档位 */
  definition: DashboardWidgetDefinition
  /** 整体禁用，如卡片已隐藏 */
  disabled?: boolean
  /** 追加到容器的样式类 */
  class?: HTMLAttributes['class']
}

const { t } = useI18n()

/** 是否还能缩小 */
const canShrink = computed(() => !props.disabled && canShrinkWidgetSpan(props.span, props.definition))

/** 是否还能放大 */
const canExpand = computed(() => !props.disabled && canExpandWidgetSpan(props.span, props.definition))
</script>

<template>
  <div :class="cn('row gap-1', props.class)">
    <ActionIconButton
      :label="t('page.dashboard.workbench.shrinkSpan')"
      :disabled="!canShrink"
      @click="emit('step', 'shrink')"
    >
      <Minus class="size-3.5" aria-hidden="true" />
    </ActionIconButton>
    <span class="min-w-8 text-center text-caption-muted font-medium">
      {{ t('page.dashboard.workbench.spanBadge', { span: props.span }) }}
    </span>
    <ActionIconButton
      :label="t('page.dashboard.workbench.expandSpan')"
      :disabled="!canExpand"
      @click="emit('step', 'expand')"
    >
      <Plus class="size-3.5" aria-hidden="true" />
    </ActionIconButton>
  </div>
</template>
