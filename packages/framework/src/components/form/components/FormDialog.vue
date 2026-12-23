<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { FormDialogWidth } from '../composables/useFormOverlay'
import { X } from '@lucide/vue'
import { provideContentReady } from '@panova/framework/components/feedback'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { Button } from '@panova/ui/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@panova/ui/components/ui/dialog'
import { cn } from '@panova/ui/lib/cn'
import { computed, toRef } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  DIALOG_WIDTH_CLASS,
  OVERLAY_FOOTER_CLASS,
  OVERLAY_HEADER_CLASS,
  OVERLAY_MAX_HEIGHT_CLASS,
  useFormOverlay,
} from '../composables/useFormOverlay'

export type { FormDialogWidth }

// 新增编辑统一用的弹窗外壳，带标题、内容区和确认取消按钮
defineOptions({ name: 'FormDialog' })

const props = withDefaults(defineProps<Props>(), {
  width: 'md',
  loading: false,
  okDisabled: false,
  hideFooter: false,
  description: '',
  contentClass: 'p-base',
  autoFocus: true,
})

/** 弹窗只发布开关和提交意图，表单保存由调用方完成 */
const emit = defineEmits<{
  /** 用户关闭或打开弹窗后的目标状态 */
  'update:open': [value: boolean]
  /** 请求提交表单，事件不携带参数 */
  'submit': []
  /** 请求取消编辑，事件不携带参数 */
  'cancel': []
}>()

/** 弹窗内容、说明和操作区的插槽 */
defineSlots<{
  /** 打开弹窗的按钮，关闭后焦点回到该按钮 */
  'trigger'?: () => unknown
  /** 弹窗中部的表单内容 */
  'default'?: () => unknown
  /** 标题下方的行内说明 */
  'description'?: () => unknown
  /** 替换默认取消和确认按钮的内容 */
  'footer'?: () => unknown
  /** 底部最左侧的辅助操作，例如测试、预览 */
  'footer-before'?: () => unknown
  /** 标题栏右上角、关闭按钮左侧的图标按钮 */
  'header-actions'?: () => unknown
}>()

interface Props {
  /** 打开状态 */
  open: boolean
  /** 对话框标题 */
  title: string
  /** 标题下方的说明 */
  description?: string
  /** 弹窗宽度：小、中、大、超大，2xl 用于左右两栏且右栏是多列列表的弹窗 */
  width?: FormDialogWidth
  /** 提交时显示加载图标并禁用确认按钮 */
  loading?: boolean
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
  /** 打开时是否聚焦第一个控件；不自动聚焦控件时，焦点落在弹窗容器 */
  autoFocus?: boolean
}

const { t } = useI18n()

/** 当前宽度预设的样式类 */
const widthClass = computed(() => DIALOG_WIDTH_CLASS[props.width])

/**
 * 不自动聚焦控件时先聚焦弹窗容器，确保键盘焦点留在弹窗内
 *
 * @param event 打开时的聚焦事件
 */
function handleOpenAutoFocus(event: Event) {
  if (!props.autoFocus) {
    event.preventDefault()
    if (event.target instanceof HTMLElement) {
      event.target.focus({ preventScroll: true })
    }
  }
}

/** 复用弹层说明、按钮文案和受控开关行为 */
const { description, cancelText, okText, openModel, handleCancel, handleSubmit } = useFormOverlay(props, emit)

/** 内容可以显示：打开时先等里面的骨架换成真实内容，避免居中的弹窗先按骨架高度出现再缩放 */
const { ready } = provideContentReady(toRef(props, 'open'))
</script>

<template>
  <Dialog v-model:open="openModel">
    <DialogTrigger v-if="$slots.trigger" as-child>
      <slot name="trigger" />
    </DialogTrigger>
    <!-- 等待期间透明且不播放打开动画，就绪后去掉这些类，动画从头播放 -->
    <DialogContent
      :show-close-button="!$slots['header-actions']"
      :class="cn(
        'col gap-0 overflow-hidden p-0',
        OVERLAY_MAX_HEIGHT_CLASS,
        !$slots['header-actions'] && 'dialog-close-trigger',
        widthClass,
        !props.autoFocus && 'focus-visible:outline-none',
        !ready && 'pointer-events-none opacity-0 data-[state=open]:animate-none',
      )"
      @open-auto-focus="handleOpenAutoFocus"
    >
      <!-- 有标题栏操作时，关闭按钮与操作按钮在同一行居中；其余弹窗为内置关闭按钮留出空间 -->
      <DialogHeader :class="cn(OVERLAY_HEADER_CLASS, !$slots['header-actions'] && 'pr-12')">
        <div class="flex items-start justify-between gap-base">
          <div class="col min-w-0 flex-1 gap-tight">
            <DialogTitle class="text-lg leading-snug">
              {{ props.title }}
            </DialogTitle>
            <DialogDescription :class="props.description.length === 0 && !$slots.description ? 'sr-only' : ''">
              <slot name="description">
                {{ description }}
              </slot>
            </DialogDescription>
          </div>
          <div v-if="$slots['header-actions']" class="row-inline shrink-0 gap-1">
            <slot name="header-actions" />
            <DialogClose as-child>
              <ActionIconButton :label="t('common.close')" :tight="false" :tooltip="false" class="text-muted-foreground">
                <X aria-hidden="true" />
              </ActionIconButton>
            </DialogClose>
          </div>
        </div>
      </DialogHeader>

      <!-- 中间内容区：必须 min-h-0，字号放大后才能在 max-h 内滚动而不是撑破弹框 -->
      <div :id="props.contentId" :class="cn('min-h-0 flex-1 overflow-y-auto', props.contentClass)">
        <slot />
      </div>

      <!-- 底部按钮：可用 footer 插槽换掉默认的取消/确认 -->
      <DialogFooter v-if="!props.hideFooter" :class="OVERLAY_FOOTER_CLASS">
        <slot name="footer">
          <!-- 辅助操作靠左，取消与提交保持靠右 -->
          <div v-if="$slots['footer-before']" class="mr-auto row-inline gap-tight">
            <slot name="footer-before" />
          </div>
          <Button variant="ghost" type="button" size="sm" @click="handleCancel">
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
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
