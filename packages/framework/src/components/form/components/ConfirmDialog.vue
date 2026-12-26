<script setup lang="ts">
import type { Ref } from 'vue'
import { TriangleExclamationPoint } from '@lucide/vue'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@panova/ui/components/ui-ext/dialog'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { Button } from '@panova/ui/components/ui/button'
import { cn } from '@panova/ui/lib/cn'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed } from 'vue'
import { DIALOG_WIDTH_CLASS, useOverlayTexts } from '../composables/useFormOverlay'

// 通用确认弹窗，用于删除、启停等需要用户再次确认的操作
defineOptions({ name: 'ConfirmDialog' })

const props = withDefaults(defineProps<Props>(), {
  destructive: true,
  loading: false,
  secondaryText: '',
  notice: false,
})

const emit = defineEmits<{
  /** 返回用户希望切换到的打开状态 */
  'update:open': [value: boolean]
  /** 用户确认当前操作，事件不携带参数 */
  'confirm': []
  /** 用户选择次要操作，事件不携带参数 */
  'secondary': []
  /** 用户取消当前操作，事件不携带参数 */
  'cancel': []
}>()

/** 提示文字下方的补充内容 */
defineSlots<{
  /** 需要列出受影响对象时使用，比如本次将开通和关闭的菜单 */
  default?: () => unknown
}>()

/** 可以一次传入确认框需要的全部状态和操作 */
export interface ConfirmDialogContext {
  open: Ref<boolean>
  message: Ref<string>
  submitting?: Ref<boolean>
  confirm: () => Promise<void> | void
  /** 次要操作，配合 `secondaryText` 使用 */
  secondary?: () => Promise<void> | void
  close: () => void
}

interface Props {
  /** 确认框需要的全部状态和操作 */
  ctx?: ConfirmDialogContext
  /** 是否打开；没有传 `ctx` 时使用 */
  open?: boolean
  /** 标题 */
  title: string
  /** 提示内容；没有传 `ctx` 时使用 */
  message?: string
  /** 破坏性操作标记 */
  destructive?: boolean
  /** 是否正在确认；没有传 `ctx` 时使用 */
  loading?: boolean
  /** 确认按钮文案 */
  okText?: string
  /** 取消按钮文案 */
  cancelText?: string
  /** 次要操作按钮文案；传入时在取消和确认之间多一个按钮，用于确认操作有两种做法的场景 */
  secondaryText?: string
  /** 单按钮模式：只告知结果、不需要用户选择时使用，只留确认按钮，点击后关闭；图标按警示色显示 */
  notice?: boolean
}

/** 受控上下文优先处理弹窗开关，独立模式才回传更新事件 */
const openModel = computed({
  get: () => props.ctx
    ? props.ctx.open.value
    : (props.open ?? false),
  set: (value: boolean) => {
    if (props.ctx) {
      if (!value)
        props.ctx.close()
    }
    else {
      emit('update:open', value)
    }
  },
})

/** 上下文消息优先于独立属性消息 */
const effectiveMessage = computed(() => props.ctx?.message.value ?? props.message ?? '')

/** 提交状态优先由受控上下文提供 */
const effectiveLoading = computed(() => props.ctx?.submitting?.value ?? props.loading)

/** 最近点击的是否为次要操作，提交中只在被点的按钮上显示加载 */
const { state: secondaryClicked, setTrue: markSecondary, setFalse: markConfirm } = useBoolean()

/** 按当前上下文执行确认操作，兼容受控上下文和独立事件两种用法；单按钮模式确认即关闭 */
function handleConfirm() {
  if (props.notice) {
    openModel.value = false
    return
  }
  markConfirm()
  if (props.ctx) {
    props.ctx.confirm()
  }
  else {
    emit('confirm')
  }
}

/** 按当前上下文执行次要操作，兼容受控上下文和独立事件两种用法 */
function handleSecondary() {
  markSecondary()
  if (props.ctx) {
    props.ctx.secondary?.()
  }
  else {
    emit('secondary')
  }
}

/** 通知取消并关闭确认弹窗 */
function handleCancel() {
  emit('cancel')
  openModel.value = false
}

/** 按钮文案缺省时使用通用确认与取消文本 */
const { cancelText, okText } = useOverlayTexts(props)

/** 按破坏性操作显示危险色；单按钮模式只告知结果，统一用警示色 */
const isDanger = computed(() => props.destructive && !props.notice)
</script>

<template>
  <Dialog v-model:open="openModel">
    <DialogContent :class="cn('dialog-close-trigger p-base', DIALOG_WIDTH_CLASS.sm)">
      <DialogHeader class="gap-tight text-left">
        <DialogTitle class="row gap-tight text-lg leading-snug">
          <TriangleExclamationPoint
            class="size-5 shrink-0"
            :class="isDanger ? 'text-destructive' : 'text-warning'"
            aria-hidden="true"
          />
          {{ props.title }}
        </DialogTitle>
        <DialogDescription class="text-sm">
          {{ effectiveMessage }}
        </DialogDescription>
      </DialogHeader>
      <slot />
      <!-- 底部：取消、可选的次要操作与确认按钮；提交中禁用两个操作按钮，避免重复提交 -->
      <DialogFooter class="flex-row items-center justify-end gap-tight">
        <Button v-if="!props.notice" type="button" variant="ghost" size="sm" @click="handleCancel">
          {{ cancelText }}
        </Button>
        <LoadingButton
          v-if="props.secondaryText && !props.notice"
          variant="outline"
          size="sm"
          :loading="effectiveLoading && secondaryClicked"
          :disabled="effectiveLoading"
          @click="handleSecondary()"
        >
          {{ props.secondaryText }}
        </LoadingButton>
        <LoadingButton
          :variant="isDanger ? 'destructive' : 'default'"
          size="sm"
          :loading="effectiveLoading && !secondaryClicked"
          :disabled="effectiveLoading"
          @click="handleConfirm()"
        >
          {{ okText }}
        </LoadingButton>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
