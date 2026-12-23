<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@panova/ui/components/ui/dropdown-menu'
import { cn } from '@panova/ui/lib/cn'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed, onScopeDispose, watch } from 'vue'
import { FloatingArrow } from '../floating-arrow'

// 鼠标悬停打开菜单，触屏与键盘沿用下拉菜单原有交互
defineOptions({ name: 'HoverDropdownMenu', inheritAttrs: false })

/** 可受控打开，也可使用内部状态；菜单位置由调用方决定 */
const props = withDefaults(defineProps<{
  /** 外部控制的打开状态，未传时使用内部状态 */
  open?: boolean
  /** 面板相对触发器弹出的方向 */
  side?: 'top' | 'right' | 'bottom' | 'left'
  /** 面板沿触发器边缘的对齐方式 */
  align?: 'start' | 'center' | 'end'
  /** 面板与触发器之间的距离 */
  sideOffset?: number
  /** 追加到菜单面板的样式类 */
  class?: HTMLAttributes['class']
  /** 悬停打开后点击触发器是否只保持面板；触发器点击自身要跳转时传 false，点击交回调用方，面板随之关闭 */
  holdOnTriggerClick?: boolean
  /** 是否显示指向触发器的箭头；开启后面板不再自己滚动，只用于短菜单 */
  arrow?: boolean
}>(), {
  open: undefined,
  holdOnTriggerClick: true,
  arrow: false,
  side: 'right',
  align: 'start',
  sideOffset: 4,
})

const emit = defineEmits<{
  /** 本次交互后的菜单打开状态 */
  'update:open': [value: boolean]
}>()

/** 触发器和菜单内容 */
defineSlots<{
  /** 悬停或点击后打开菜单的元素 */
  trigger?: () => unknown
  /** 菜单项 */
  default?: () => unknown
}>()

/** 未传受控 open 时使用组件内部的菜单状态 */
const { state: internalOpen, setValue: setInternalOpen } = useBoolean()

/** 外部打开状态优先于内部状态 */
const open = computed(() => props.open ?? internalOpen.value)

/** 区分鼠标悬停与键盘打开，以决定焦点处理方式 */
const { state: pointerOpened, setValue: setPointerOpened } = useBoolean()

let closeTimer: ReturnType<typeof setTimeout> | undefined

/**
 * 同步内部菜单状态并通知受控调用方
 * @param value 菜单目标打开状态
 */
function setOpen(value: boolean) {
  setInternalOpen(value)
  emit('update:open', value)
}

/**
 * 取消等待中的悬停关闭动作
 */
function cancelClose() {
  clearTimeout(closeTimer)
  closeTimer = undefined
}

/**
 * 菜单组件自身改变打开状态时取消悬停计时器
 * @param value 菜单组件回传的打开状态
 */
function handleOpenChange(value: boolean) {
  cancelClose()
  setOpen(value)
}

/**
 * 非触屏指针进入后立即打开菜单
 * @param event 指针进入触发器的事件
 */
function handlePointerEnter(event: PointerEvent) {
  if (event.pointerType === 'touch') {
    return
  }
  cancelClose()
  if (!open.value) {
    setPointerOpened(true)
    setOpen(true)
  }
}

/**
 * 留出穿过触发器与面板间隙的时间，进入面板后取消关闭
 * @param event 指针离开触发器或面板的事件
 */
function handlePointerLeave(event: PointerEvent) {
  if (event.pointerType === 'touch' || !pointerOpened.value) {
    return
  }
  cancelClose()
  closeTimer = setTimeout(setOpen, 180, false)
}

/**
 * 鼠标悬停已打开时，点击入口保持面板；触屏与键盘仍沿用默认切换，调用方要自己处理点击时不拦截
 * @param event 触发器的点击事件
 */
function handleTriggerClick(event: MouseEvent) {
  if (props.holdOnTriggerClick && pointerOpened.value && open.value && event.detail > 0) {
    cancelClose()
    event.preventDefault()
    event.stopPropagation()
  }
}

/**
 * 键盘操作清除鼠标打开标记，右侧菜单支持方向键展开
 * @param event 触发器的键盘事件
 */
function handleTriggerKeydown(event: KeyboardEvent) {
  setPointerOpened(false)
  cancelClose()
  if (props.side === 'right' && event.key === 'ArrowRight') {
    event.preventDefault()
    setOpen(true)
  }
}

/**
 * 悬停打开时不夺取日历或表单的焦点；键盘打开仍使用菜单的默认焦点管理
 * @param event 下拉菜单请求自动聚焦的事件
 */
function handleAutoFocus(event: Event) {
  if (pointerOpened.value) {
    event.preventDefault()
  }
}

watch(open, (value) => {
  if (!value) {
    cancelClose()
  }
})
onScopeDispose(cancelClose)
</script>

<template>
  <DropdownMenu :open="open" :modal="false" @update:open="handleOpenChange">
    <DropdownMenuTrigger
      as-child
      @pointerenter="handlePointerEnter"
      @pointerleave="handlePointerLeave"
      @keydown="handleTriggerKeydown"
      @click.capture="handleTriggerClick"
    >
      <slot name="trigger" />
    </DropdownMenuTrigger>
    <DropdownMenuContent
      :side="props.side"
      :align="props.align"
      :side-offset="props.sideOffset"
      :collision-padding="8"
      :class="cn(props.arrow && 'relative overflow-visible', props.class)"
      @pointerenter="cancelClose"
      @pointerleave="handlePointerLeave"
      @open-auto-focus="handleAutoFocus"
      @close-auto-focus="handleAutoFocus"
    >
      <slot />
      <FloatingArrow v-if="props.arrow" kind="dropdown-menu" />
    </DropdownMenuContent>
  </DropdownMenu>
</template>
