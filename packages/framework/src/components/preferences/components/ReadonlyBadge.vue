<script setup lang="ts">
import { Tooltip, TooltipContent, TooltipTrigger } from '@panova/ui/components/ui/tooltip'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { useI18n } from 'vue-i18n'

// 只读字段标记，显示在字段标签旁，悬停时说明不可编辑的原因
defineOptions({ name: 'ReadonlyBadge' })

const { t } = useI18n()
</script>

<template>
  <Tooltip :delay-duration="300">
    <TooltipTrigger as-child>
      <span class="shrink-0" :class="[BADGE_BASE_CLASS, TONE_CLASS.muted]">
        {{ t('preferences.readonly.label') }}
      </span>
    </TooltipTrigger>
    <TooltipContent side="bottom" class="text-xs">
      {{ t('preferences.readonly.hint') }}
    </TooltipContent>
  </Tooltip>
</template>
