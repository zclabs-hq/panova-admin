<script setup lang="ts">
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE } from '@panova/framework/enums'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { computed } from 'vue'

// 展示日志来源
defineOptions({ name: 'LogSourceBadge' })

const props = defineProps<{
  /** 日志产生的来源 */
  source?: Nullable<string>
}>()

/** 日志来源字典 */
const sourceDict = useDict(DICT_TYPE.LOG_SOURCE)

/** 当前来源或可见范围对应的展示文案 */
const label = computed(() => sourceDict.label(props.source))
</script>

<template>
  <span :class="[BADGE_BASE_CLASS, TONE_CLASS.muted]">{{ label }}</span>
</template>
