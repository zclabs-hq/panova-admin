<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Tooltip, TooltipContent, TooltipTrigger } from '@panova/ui/components/ui/tooltip'
import { cn } from '@panova/ui/lib/cn'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useTemplateRef } from 'vue'

// 数据表格省略号单元格
defineOptions({ name: 'DataTableEllipsisCell' })

const props = defineProps<Props>()

/** 外部提供的单元格完整内容 */
defineSlots<{
  /** 单元格主体内容，溢出时 Tooltip 里也显示同样的内容 */
  default?: () => unknown
}>()

interface Props {
  /** 触发元素的额外 class，常用来覆盖对齐方式 */
  class?: HTMLAttributes['class']
}

const triggerRef = useTemplateRef<HTMLElement>('trigger')

/** 完整内容弹层的开关状态 */
const { state: open, setValue: setOpen } = useBoolean(false)

/** 仅当内容真正发生溢出时才打开 Tooltip，短文本不额外使用 */
function handlePointerEnter() {
  const el = triggerRef.value

  if (!el) {
    return
  }

  if (el.scrollWidth > el.clientWidth) {
    setOpen(true)
  }
}

/** 鼠标离开单元格时关闭展开的全文提示 */
function handlePointerLeave() {
  setOpen(false)
}
</script>

<template>
  <!-- 单元格文字太长时截断，鼠标移上去才用气泡显示全文 -->
  <Tooltip :open="open" :delay-duration="150">
    <TooltipTrigger as-child>
      <div
        ref="trigger"
        :class="cn('block w-full truncate', props.class)"
        @pointerenter="handlePointerEnter"
        @pointerleave="handlePointerLeave"
      >
        <slot />
      </div>
    </TooltipTrigger>
    <!-- 复用单元格内容时，次要文字沿用 Tooltip 的文字颜色 -->
    <TooltipContent class="max-w-sm wrap-break-word">
      <slot />
    </TooltipContent>
  </Tooltip>
</template>
