<script setup lang="ts">
import { TriangleExclamationPoint } from '@lucide/vue'
import { Tooltip, TooltipContent, TooltipTrigger } from '@panova/ui/components/ui/tooltip'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'

interface Props {
  /** 按展示顺序排列的指标 */
  stats: readonly {
    key: string
    label: string
    value: string
    warning?: { value: string, label: string }
    toneClass?: string
  }[]
}

// 平台首页指标网格，随卡片宽度排列为两列或四列
defineOptions({ name: 'PlatformKpiGrid' })

const props = defineProps<Props>()
</script>

<template>
  <div class="@container">
    <dl class="grid grid-cols-2 gap-base border-t pt-base @xl:grid-cols-4">
      <div
        v-for="stat in props.stats"
        :key="stat.key"
        class="col min-w-0 gap-tight"
      >
        <dt class="text-description-muted">
          {{ stat.label }}
        </dt>
        <dd class="row min-w-0 gap-tight">
          <span class="text-2xl leading-none font-semibold" :class="stat.toneClass">
            {{ stat.value }}
          </span>
          <Tooltip v-if="stat.warning">
            <TooltipTrigger as-child>
              <span
                role="img"
                tabindex="0"
                :aria-label="stat.warning.label"
                :class="[BADGE_BASE_CLASS, TONE_CLASS.warning]"
                class="min-w-0 cursor-help focus-ring"
              >
                <TriangleExclamationPoint class="size-3.5 shrink-0" aria-hidden="true" />
                <span class="truncate">{{ stat.warning.value }}</span>
              </span>
            </TooltipTrigger>
            <TooltipContent>{{ stat.warning.label }}</TooltipContent>
          </Tooltip>
        </dd>
      </div>
    </dl>
  </div>
</template>
