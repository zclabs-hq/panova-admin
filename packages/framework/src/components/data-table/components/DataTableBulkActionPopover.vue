<script setup lang="ts">
import type { ConfirmPopoverContext } from '@panova/framework/components/form'
import type { PopoverContentProps } from 'reka-ui'
import type { Component } from 'vue'
import { ConfirmPopover } from '@panova/framework/components/form'
import { Button } from '@panova/ui/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@panova/ui/components/ui/tooltip'

// 表格批量操作条里的确认气泡包装，默认在操作条上方居中弹出
defineOptions({ name: 'DataTableBulkActionPopover' })

const props = withDefaults(defineProps<Props>(), {
  destructive: false,
  disabled: false,
  disabledReason: '',
  side: 'top',
  align: 'center',
})

/** 传入自定义触发按钮时使用默认插槽，省略则按 `label` 与 `icon` 渲染按钮 */
defineSlots<{
  /** 自定义触发元素 */
  default?: () => unknown
}>()

interface Props {
  /** 确认提示与提交回调上下文 */
  ctx: ConfirmPopoverContext
  /** 按钮文案，未传 `okText` 时同时作为气泡确认按钮文案 */
  label?: string
  /** 按钮前置图标 */
  icon?: Component
  /** 是否为危险操作；开启时按钮和确认按钮均显示危险红 */
  destructive?: boolean
  /** 气泡确认按钮文案，默认取 `label` */
  okText?: string
  /** 禁用触发按钮与确认气泡 */
  disabled?: boolean
  /** 禁用原因提示文案；传入且处于禁用态时在触发元素外展示提示气泡 */
  disabledReason?: string
  /** 气泡弹出方向，默认在上方显示 */
  side?: PopoverContentProps['side']
  /** 气泡对齐方式 */
  align?: PopoverContentProps['align']
}
</script>

<template>
  <Tooltip v-if="props.disabled && props.disabledReason">
    <TooltipTrigger as-child>
      <span class="inline-block" tabindex="0">
        <slot>
          <Button
            type="button"
            size="sm"
            :variant="props.destructive ? 'ghost' : 'default'"
            disabled
            :class="props.destructive && 'danger-action-state'"
          >
            <component :is="props.icon" v-if="props.icon" class="size-4" aria-hidden="true" />
            {{ props.label }}
          </Button>
        </slot>
      </span>
    </TooltipTrigger>
    <TooltipContent :side="props.side">
      {{ props.disabledReason }}
    </TooltipContent>
  </Tooltip>
  <ConfirmPopover
    v-else
    :ctx="props.ctx"
    :destructive="props.destructive"
    :disabled="props.disabled"
    :ok-text="props.okText ?? props.label"
    :side="props.side"
    :align="props.align"
  >
    <slot>
      <Button
        type="button"
        size="sm"
        :variant="props.destructive ? 'ghost' : 'default'"
        :disabled="props.disabled"
        :class="props.destructive && 'danger-action-state'"
      >
        <component :is="props.icon" v-if="props.icon" class="size-4" aria-hidden="true" />
        {{ props.label }}
      </Button>
    </slot>
  </ConfirmPopover>
</template>
