<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { FormSheetWidth } from '../composables/useFormOverlay'
import { X } from '@lucide/vue'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { Button } from '@panova/ui/components/ui/button'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@panova/ui/components/ui/sheet'
import { cn } from '@panova/ui/lib/cn'
import { useConfirmDialog } from '@vueuse/core'
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  OVERLAY_FOOTER_CLASS,
  OVERLAY_HEADER_CLASS,
  SHEET_WIDTH_CLASS,
  useFormOverlay,
} from '../composables/useFormOverlay'
import ConfirmDialog from './ConfirmDialog.vue'

export type { FormSheetWidth }

// 新增编辑统一用的抽屉外壳，带标题、内容区和确认取消按钮
defineOptions({ name: 'FormSheet' })

const props = withDefaults(defineProps<Props>(), {
  width: 'md',
  loading: false,
  okDisabled: false,
  hideFooter: false,
  description: '',
  inlineDescription: false,
  contentClass: 'p-base',
})

const emit = defineEmits<{
  /** 用户希望切换到的抽屉打开状态 */
  'update:open': [value: boolean]
  /** 请求提交表单，事件不携带参数 */
  'submit': []
  /** 请求取消编辑，事件不携带参数 */
  'cancel': []
}>()

/** 默认插槽放表单，底部插槽可替换标准操作按钮 */
defineSlots<{
  /** 可滚动的表单内容 */
  'default'?: () => unknown
  /** 自定义底部操作区 */
  'footer'?: () => unknown
  /** 标题旁的补充标记 */
  'after-title'?: () => unknown
  /** 标题栏右侧、关闭按钮左边的附加按钮 */
  'header-actions'?: () => unknown
  /** 底部最左侧的辅助操作，例如测试、预览 */
  'footer-before'?: () => unknown
}>()

interface Props {
  /** 打开状态 */
  open: boolean
  /** 标题 */
  title: string
  /** 标题的辅助说明 */
  description?: string
  /** 短说明与标题横排，附加按钮随可用宽度换行 */
  inlineDescription?: boolean
  /** 宽度预设 */
  width?: FormSheetWidth
  /** 提交时显示加载图标并禁用确认按钮 */
  loading?: boolean
  /** 用户关闭抽屉时，是否需要确认放弃未保存的修改 */
  dirty?: boolean
  /** 确认按钮文案，默认使用通用文案 */
  okText?: string
  /** 取消按钮文案，默认使用通用文案 */
  cancelText?: string
  /** 禁用确认按钮 */
  okDisabled?: boolean
  /** 使用自定义底部内容时，隐藏默认按钮 */
  hideFooter?: boolean
  /** 当前表单的稳定作用域，供失败提交后定位字段 */
  contentId?: string
  /** 内容区域的额外样式类 */
  contentClass?: HTMLAttributes['class']
}

/** 当前宽度预设的样式类 */
const widthClass = computed(() => SHEET_WIDTH_CLASS[props.width])

/** 复用弹层说明、按钮文案和取消提交规则 */
const { description, cancelText, okText, openModel, handleCancel, handleSubmit } = useFormOverlay(props, emit)

const { t } = useI18n()

/** 用户关闭有修改的抽屉时使用的确认弹窗 */
const discard = useConfirmDialog()

/**
 * 关闭按钮、Esc、遮罩和底部取消共用检查，确认后才通知调用方关闭
 *
 * @param canceled 是否由底部取消按钮触发
 */
async function handleClose(canceled = false) {
  if (props.dirty) {
    if (discard.isRevealed.value || (await discard.reveal()).isCanceled || !props.open)
      return
  }
  if (canceled)
    handleCancel()
  else
    openModel.value = false
}

/**
 * 转发抽屉开关请求，关闭时先检查未保存的修改
 * @param open 请求切换到的打开状态
 */
function handleOpenChange(open: boolean) {
  if (open)
    openModel.value = true
  else
    void handleClose()
}

// 保存成功等外部关闭动作不需要确认，也应关闭已经打开的放弃确认框
watch(() => props.open, (open) => {
  if (!open && discard.isRevealed.value)
    discard.cancel()
})
</script>

<template>
  <Sheet :open="openModel" @update:open="handleOpenChange">
    <SheetContent
      :class="cn(
        'col gap-0 p-0',
        $slots['header-actions'] ? '[&>button.absolute.top-4.right-4]:hidden' : 'dialog-close-trigger',
        widthClass,
      )"
    >
      <!-- 有标题栏操作时，关闭按钮放进同一行 -->
      <SheetHeader :class="cn(OVERLAY_HEADER_CLASS, !$slots['header-actions'] && 'pr-12')">
        <div :class="props.inlineDescription ? 'row min-w-0 flex-wrap gap-x-base gap-y-tight' : 'flex items-start justify-between gap-base'">
          <div :class="props.inlineDescription ? 'row min-w-0 flex-auto flex-wrap gap-x-base gap-y-tight' : 'col min-w-0 flex-1 gap-tight'">
            <SheetTitle
              :class="cn(
                'text-lg leading-snug',
                props.inlineDescription ? 'row-inline min-w-0 flex-wrap gap-tight break-words' : $slots['after-title'] && 'row-inline gap-tight',
              )"
            >
              {{ props.title }}
              <!-- 标题旁的补充标记，例如来源徽标 -->
              <slot name="after-title" />
            </SheetTitle>
            <SheetDescription :class="cn(props.inlineDescription && 'min-w-0 break-words', props.description.length === 0 && 'sr-only')">
              {{ description }}
            </SheetDescription>
          </div>
          <div
            v-if="$slots['header-actions']"
            :class="props.inlineDescription ? 'ml-auto row shrink-0 gap-1' : 'row-inline shrink-0 gap-1'"
          >
            <slot name="header-actions" />
            <SheetClose as-child>
              <ActionIconButton :label="t('common.close')" :tight="false" :tooltip="false" class="text-muted-foreground">
                <X aria-hidden="true" />
              </ActionIconButton>
            </SheetClose>
          </div>
        </div>
      </SheetHeader>

      <!-- 表单较长时只滚动内容区 -->
      <div :id="props.contentId" :class="cn('min-h-0 flex-1 overflow-y-auto', props.contentClass)">
        <slot />
      </div>

      <!-- 调用方可以通过 footer 插槽替换底部按钮 -->
      <SheetFooter v-if="!props.hideFooter" :class="OVERLAY_FOOTER_CLASS">
        <slot name="footer">
          <!-- 辅助操作靠左，取消与提交保持靠右 -->
          <div v-if="$slots['footer-before']" class="mr-auto row-inline gap-tight">
            <slot name="footer-before" />
          </div>
          <Button variant="ghost" type="button" size="sm" @click="handleClose(true)">
            {{ cancelText }}
          </Button>
          <LoadingButton
            size="sm"
            :loading="props.loading"
            :disabled="props.okDisabled"
            @click="handleSubmit"
          >
            {{ okText }}
          </LoadingButton>
        </slot>
      </SheetFooter>

      <ConfirmDialog
        :open="discard.isRevealed.value"
        :title="t('form.discardTitle')"
        :message="t('form.discardMessage')"
        :ok-text="t('form.discardConfirm')"
        @update:open="open => !open && discard.cancel()"
        @confirm="discard.confirm()"
      />
    </SheetContent>
  </Sheet>
</template>
