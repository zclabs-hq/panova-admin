<script setup lang="ts">
import { Button } from '@panova/ui/components/ui/button'

// 侧栏可选列表行，点击整行选中
defineOptions({ name: 'PanelSelectRow' })

const props = withDefaults(defineProps<{
  /** 标记当前行已选中，并同步按钮的按下状态 */
  selected?: boolean
  /** 禁止选择当前行 */
  disabled?: boolean
  /** 多行内容自适应高度，单行与常规按钮同高 */
  stacked?: boolean
}>(), { selected: false, disabled: false, stacked: true })

const emit = defineEmits<{
  /** 通过行主按钮确认选择，事件不携带参数 */
  select: []
}>()

/** 行内显示的内容 */
defineSlots<{
  /** 行的名称、图标和计数 */
  default?: () => unknown
}>()
</script>

<template>
  <div class="row min-w-0 interactive-muted rounded-md text-sm" :class="props.selected && 'option-row-selected'">
    <Button
      type="button"
      variant="ghost"
      size="sm"
      class="min-w-0 flex-1 justify-start gap-tight px-tight text-left font-normal hover:bg-transparent hover:text-inherit has-[>svg]:px-tight"
      :class="props.stacked ? 'h-auto min-h-control-spacious py-1 whitespace-normal' : 'h-control py-0 whitespace-nowrap'"
      :aria-pressed="props.selected"
      :disabled="props.disabled"
      @click="emit('select')"
    >
      <slot />
    </Button>
  </div>
</template>
