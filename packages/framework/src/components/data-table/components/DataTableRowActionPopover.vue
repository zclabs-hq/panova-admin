<script setup lang="ts" generic="TRow">
import type { ConfirmPopoverContext } from '@panova/framework/components/form'
import type { PopoverContentProps } from 'reka-ui'
import type { DataTableRowActionSlotProps } from '../types'
import { ConfirmPopover } from '@panova/framework/components/form'

// 表格行内操作气泡包装，绑定 `#action-<key>` 暴露的触发器并同步按钮状态与危险样式
defineOptions({ name: 'DataTableRowActionPopover' })

const props = withDefaults(defineProps<Props>(), {
  destructive: undefined,
  side: 'bottom',
  align: 'end',
})

interface Props {
  /** 由 `#action-<key>` 插槽传入的行操作上下文 */
  action: DataTableRowActionSlotProps<TRow>
  /** 气泡确认的提示文案与提交回调 */
  ctx: ConfirmPopoverContext
  /** 确认按钮文案，默认取当前操作的标题或提示 */
  okText?: string
  /** 危险操作标记，默认跟随行操作配置的 `destructive` */
  destructive?: boolean
  /** 气泡相对触发按钮的弹出方向 */
  side?: PopoverContentProps['side']
  /** 气泡相对触发按钮的对齐方式 */
  align?: PopoverContentProps['align']
}
</script>

<template>
  <ConfirmPopover
    :ctx="props.ctx"
    :disabled="props.action.disabled"
    :destructive="props.destructive ?? props.action.destructive"
    :ok-text="props.okText ?? props.action.title"
    :side="props.side"
    :align="props.align"
  >
    <component :is="props.action.trigger" />
  </ConfirmPopover>
</template>
