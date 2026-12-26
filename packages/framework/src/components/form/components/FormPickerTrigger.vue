<script setup lang="ts">
import { CalendarIcon } from '@lucide/vue'
import { Button } from '@panova/ui/components/ui/button'
import { useInputGroupLabel } from '@panova/ui/composables/useInputGroupLabel'
import { cn } from '@panova/ui/lib/cn'

// 日期类选择器的触发按钮；id、aria-* 等属性由调用方原样传给按钮
defineOptions({ name: 'FormPickerTrigger' })

const props = withDefaults(defineProps<{
  /** 按钮上显示的已选值或占位文案 */
  label: string
  /** 尚未选值，按占位样式显示 */
  empty?: boolean
  /** default 独立描边；group 嵌进 InputGroup，不再画第二层盒子 */
  variant?: 'default' | 'group'
  /** 禁止打开弹层 */
  disabled?: boolean
}>(), {
  empty: false,
  variant: 'default',
  disabled: false,
})

/** 组内日期按钮沿用左侧标题 */
const groupLabel = useInputGroupLabel()
</script>

<template>
  <Button
    data-form-control
    :aria-label="props.variant === 'group' ? groupLabel : undefined"
    :data-placeholder="props.empty ? '' : undefined"
    :data-group-focus="props.variant === 'group' ? '' : undefined"
    type="button"
    :variant="props.variant === 'group' ? 'ghost' : 'outline'"
    :disabled="props.disabled"
    :class="props.variant === 'group'
      ? 'input-group-picker-trigger'
      : 'h-control w-full min-w-0 justify-start px-tight text-left font-normal'"
  >
    <!-- 文字放在首个子元素里，ClearableControl 靠它给清除按钮留出位置 -->
    <span :class="cn('row w-full min-w-0 gap-tight', props.variant === 'group' && 'px-tight')">
      <CalendarIcon v-if="props.variant === 'default'" class="size-4 shrink-0" aria-hidden="true" />
      <span class="min-w-0 flex-1 truncate">{{ props.label }}</span>
    </span>
  </Button>
</template>
