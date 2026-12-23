<script setup lang="ts">
import type { PopoverContentProps } from 'reka-ui'
import { TriangleExclamationPoint } from '@lucide/vue'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { Button } from '@panova/ui/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@panova/ui/components/ui/popover'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed } from 'vue'
import { useOverlayTexts } from '../composables/useFormOverlay'

// 气泡确认：点击触发元素后在旁边弹出确认，用于行内删除这类不需要更多说明的操作
defineOptions({ name: 'ConfirmPopover' })

const props = withDefaults(defineProps<Props>(), {
  destructive: true,
  disabled: false,
  side: 'bottom',
  align: 'end',
})

/** 触发元素 */
defineSlots<{
  /** 点击后打开确认气泡的元素，通常是一个按钮 */
  default?: () => unknown
}>()

/** 可以一次传入气泡确认需要的提示文案和确认回调 */
export interface ConfirmPopoverContext {
  /** 按当前待处理状态生成的确认提示 */
  message: () => string
  /** 确认后执行，返回 `false` 时保留气泡，例如前置检查没通过或请求失败 */
  onConfirm: () => Promise<boolean | void> | boolean | void
}

interface Props {
  /** 气泡确认的提示与确认回调，优先于独立的 message 与 onConfirm */
  ctx?: ConfirmPopoverContext
  /** 确认提示；没有传 `ctx` 时使用 */
  message?: string
  /** 确认后执行，返回 `false` 时保留气泡；没有传 `ctx` 时使用 */
  onConfirm?: () => Promise<boolean | void> | boolean | void
  /** 破坏性操作标记 */
  destructive?: boolean
  /** 禁用时点击触发元素不打开气泡 */
  disabled?: boolean
  /** 确认按钮文案 */
  okText?: string
  /** 气泡相对触发元素的方向 */
  side?: PopoverContentProps['side']
  /** 气泡与触发元素的对齐方式 */
  align?: PopoverContentProps['align']
}

/** 气泡开关 */
const { state: open, setFalse: close, setValue: setOpen } = useBoolean()

/** 确认提交状态 */
const { state: submitting, setTrue: startSubmit, setFalse: stopSubmit } = useBoolean()

/** 提交过程中不响应外部关闭，避免请求还在进行时气泡消失 */
const openModel = computed({
  get: () => open.value,
  set: (value: boolean) => {
    if (!submitting.value)
      setOpen(value)
  },
})

/** 按钮文案缺省时使用通用确认与取消文本 */
const { cancelText, okText } = useOverlayTexts(props)

/** 上下文文案优先于独立属性文案 */
const effectiveMessage = computed(() => props.ctx?.message() ?? props.message ?? '')

/** 执行确认回调，成功后关闭气泡 */
async function handleConfirm() {
  // 1. 优先读取上下文中的确认回调，未提供回调时直接关闭气泡
  const action = props.ctx?.onConfirm ?? props.onConfirm

  if (!action) {
    close()
    return
  }

  // 2. 执行确认回调并在未显式中止时关闭气泡
  startSubmit()
  try {
    const result = await action()

    if (result !== false)
      close()
  }
  finally {
    stopSubmit()
  }
}
</script>

<template>
  <Popover v-model:open="openModel">
    <PopoverTrigger as-child :disabled="props.disabled">
      <slot />
    </PopoverTrigger>
    <!-- 气泡挂在 body 下，阻止点击冒泡到表格行 -->
    <PopoverContent
      :side="props.side"
      :align="props.align"
      class="col w-64 gap-base p-base"
      @click.stop
    >
      <div class="flex items-start gap-tight">
        <TriangleExclamationPoint
          class="mt-0.5 size-4 shrink-0"
          :class="props.destructive ? 'text-destructive' : 'text-warning'"
          aria-hidden="true"
        />
        <p class="min-w-0 text-sm break-words">
          {{ effectiveMessage }}
        </p>
      </div>
      <div class="row justify-end gap-tight">
        <Button type="button" variant="ghost" size="sm" :disabled="submitting" @click="close">
          {{ cancelText }}
        </Button>
        <LoadingButton
          :variant="props.destructive ? 'destructive' : 'default'"
          size="sm"
          :loading="submitting"
          @click="handleConfirm"
        >
          {{ okText }}
        </LoadingButton>
      </div>
    </PopoverContent>
  </Popover>
</template>
