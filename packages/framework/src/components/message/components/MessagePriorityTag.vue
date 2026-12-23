<script setup lang="ts">
import type { MESSAGE_PRIORITY } from '@panova/framework/enums'
import type { HTMLAttributes } from 'vue'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE } from '@panova/framework/enums'
import { cn } from '@panova/ui/lib/cn'
import { BADGE_BASE_CLASS } from '@panova/ui/lib/tone'
import { isNoticeablePriority, PRIORITY_TAG_CLASS } from '../utils/priority'

// 优先级标签：只显示重要和紧急，我的消息列表、详情和顶部公告横幅共用
defineOptions({ name: 'MessagePriorityTag' })

const props = defineProps<Props>()

interface Props {
  /** 优先级，普通或为空时不显示 */
  priority?: MESSAGE_PRIORITY
  /** 追加样式 */
  class?: HTMLAttributes['class']
}

/** 消息优先级字典 */
const priorityDict = useDict(DICT_TYPE.MESSAGE_PRIORITY)
</script>

<template>
  <span v-if="isNoticeablePriority(props.priority)" :class="cn(BADGE_BASE_CLASS, PRIORITY_TAG_CLASS[props.priority], props.class)">
    {{ priorityDict.label(props.priority) }}
  </span>
</template>
