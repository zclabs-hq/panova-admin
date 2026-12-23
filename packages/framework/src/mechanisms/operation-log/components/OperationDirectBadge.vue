<script setup lang="ts">
import { cn } from '@panova/ui/lib/cn'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { useI18n } from 'vue-i18n'

// “未经系统”标记，直接修改数据库产生的记录使用琥珀色
defineOptions({ name: 'OperationDirectBadge' })

const { t } = useI18n()
</script>

<template>
  <span :class="cn(BADGE_BASE_CLASS, TONE_CLASS.warning, 'shrink-0')">
    {{ t('page.operationLog.direct') }}
  </span>
</template>
