<script setup lang="ts">
import type { LogResult } from '@panova/framework/enums'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE } from '@panova/framework/enums'
import { getIcon } from '@panova/ui/lib/icons'
import { BADGE_BASE_CLASS } from '@panova/ui/lib/tone'

// 展示日志执行结果，文案、颜色和图标都取字典
defineOptions({ name: 'LogResultBadge' })

const props = defineProps<{
  /** 日志执行结果 */
  result: LogResult
}>()

/** 日志结果字典 */
const resultDict = useDict(DICT_TYPE.LOG_RESULT)
</script>

<template>
  <span :class="[BADGE_BASE_CLASS, resultDict.colorClass(props.result)]">
    <component :is="getIcon(resultDict.extraValue(props.result, 'icon'))" class="status-indicator size-3" aria-hidden="true" />
    {{ resultDict.label(props.result) }}
  </span>
</template>
