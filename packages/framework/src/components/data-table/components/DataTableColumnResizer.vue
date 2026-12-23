<script setup lang="ts" generic="TRow extends RowData">
import type { RowData } from '@tanstack/vue-table'
import type { DataTableHeaderInstance } from '../types'
import { cn } from '@panova/ui/lib/cn'
import { useEventListener, useTimeoutFn } from '@vueuse/core'
import { clamp, noop } from 'es-toolkit'
import { computed, onScopeDispose } from 'vue'
import { useI18n } from 'vue-i18n'

// 数据表格列宽调整手柄
defineOptions({ name: 'DataTableColumnResizer' })

const props = defineProps<Props>()

const { t } = useI18n()

/** 方向键每次调整的像素数，取全表吸附步长的整数倍 */
const KEYBOARD_RESIZE_STEP = 10

interface Props {
  /** 当前表头单元格 */
  header: DataTableHeaderInstance<TRow>
}

/** 只有最末级表头且该列允许调整宽度时，才显示拖动手柄 */
const canResize = computed(() =>
  !props.header.isPlaceholder
  && props.header.colSpan === 1
  && props.header.column.getCanResize(),
)

/** 是否正在调整列宽，直接使用 TanStack Table 的状态 */
const isResizing = computed(() => props.header.column.getIsResizing())

/** 列名优先使用当前语言下的表头文字 */
const columnLabel = computed(() => {
  const { column } = props.header

  return typeof column.columnDef.header === 'string'
    ? column.columnDef.header
    : column.id
})

/**
 * 在 `onEnd` 模式下，拖动时列宽不变，指示线根据 `deltaOffset` 跟随光标；
 * 松手后由 TanStack 一次性提交列宽
 */
const resizeIndicatorStyle = computed(() => {
  if (!isResizing.value) {
    return undefined
  }

  const deltaOffset = props.header.getContext().table.atoms.columnResizing.get().deltaOffset ?? 0

  return { '--resize-offset': `${deltaOffset}px` }
})

/**
 * 拦截拖动列宽结束后浏览器补发的点击事件，避免继续触发其他操作
 *
 * @param event 拖动结束后浏览器补发的点击事件
 */
function stopNextClick(event: Event) {
  event.stopPropagation()
}

/** 摘掉点击拦截；未拦截时为空操作 */
let stopClickSuppressor = noop

/** 摘掉尚未触发的松手监听；未监听时为空操作 */
let stopPointerRelease = noop

/** 在窗口外结束拖动时不会触发点击，短暂等待后移除点击拦截，避免影响下一次正常点击 */
const { start: startReleaseTimer, stop: stopReleaseTimer } = useTimeoutFn(() => stopClickSuppressor(), 240, { immediate: false })

/** 摘掉点击拦截、松手监听和延迟任务 */
function disposeClickSuppressor() {
  stopPointerRelease()
  stopClickSuppressor()
  stopReleaseTimer()
}

onScopeDispose(disposeClickSuppressor)

/**
 * 拖动开始时在 window 捕获阶段拦住随后补发的点击，避免松手触发表头排序
 * @param startEvent 开始拖动列宽时的鼠标或触摸事件
 */
function suppressClickAfterResize(startEvent: MouseEvent | TouchEvent) {
  disposeClickSuppressor()
  stopClickSuppressor = useEventListener(window, 'click', stopNextClick, { capture: true, once: true })
  stopPointerRelease = useEventListener(
    window,
    startEvent.type === 'touchstart'
      ? 'touchend'
      : 'mouseup',
    () => startReleaseTimer(),
    { capture: true, once: true },
  )
}

/**
 * 将鼠标或触摸事件交给 TanStack Table 的列宽调整函数
 *
 * @param event 开始拖动时的鼠标或触摸事件
 */
function handleResizeStart(event: MouseEvent | TouchEvent) {
  if (!canResize.value) {
    return
  }

  event.preventDefault()
  suppressClickAfterResize(event)
  props.header.getResizeHandler()(event)
}

/** 恢复当前列的初始宽度，与双击手柄共用 */
function handleResetSize() {
  if (!canResize.value) {
    return
  }

  props.header.column.resetSize()
}

/**
 * 方向键调整列宽，Home、Enter 或空格恢复默认宽度
 *
 * @param event 焦点在列宽手柄上时的按键事件
 */
function handleResizeKeydown(event: KeyboardEvent) {
  // 1. 只接管调整列宽的按键，恢复默认值时忽略长按产生的重复事件
  const reset = event.key === 'Home' || event.key === 'Enter' || event.key === ' '

  if (!reset && event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')
    return

  event.preventDefault()
  event.stopPropagation()
  if (!canResize.value || isResizing.value)
    return
  if (reset) {
    if (!event.repeat)
      handleResetSize()
    return
  }

  // 2. 按表格的书写方向换算增减量，将新宽度限制在该列允许的范围内
  const { table, column } = props.header.getContext()

  const expanding = event.key === (table.options.columnResizeDirection === 'rtl'
    ? 'ArrowLeft'
    : 'ArrowRight')

  const size = column.getSize()

  const next = clamp(
    size + (expanding
      ? KEYBOARD_RESIZE_STEP
      : -KEYBOARD_RESIZE_STEP),
    column.columnDef.minSize ?? 0,
    column.columnDef.maxSize ?? Number.MAX_SAFE_INTEGER,
  )

  if (next !== size)
    table.setColumnSizing(previous => ({ ...previous, [column.id]: next }))
}
</script>

<template>
  <!-- 列宽拖动手柄：拖右边缘调整列宽，双击恢复默认宽度 -->
  <div
    v-if="canResize"
    draggable="false"
    data-column-resize
    role="separator"
    tabindex="0"
    aria-orientation="vertical"
    aria-keyshortcuts="ArrowLeft ArrowRight Home Enter Space"
    :class="cn(
      'absolute top-0 right-0 z-20 h-full w-3 cursor-col-resize touch-none focus-ring select-none',
      'focus-visible:ring-offset-1',
      isResizing && 'text-primary',
    )"
    :aria-label="t('dataTable.resizeColumn', { column: columnLabel })"
    :aria-valuemin="props.header.column.columnDef.minSize ?? 0"
    :aria-valuemax="props.header.column.columnDef.maxSize ?? Number.MAX_SAFE_INTEGER"
    :aria-valuenow="props.header.column.getSize()"
    :title="t('dataTable.resizeColumnHint')"
    @click.stop
    @dblclick.stop="handleResetSize"
    @keydown="handleResizeKeydown"
    @mousedown.stop="handleResizeStart"
    @touchstart.stop.prevent="handleResizeStart"
    @dragstart.stop.prevent
  >
    <span
      :style="resizeIndicatorStyle"
      :class="cn(
        'absolute top-1/2 right-0 h-4 w-px translate-x-(--resize-offset) -translate-y-1/2 bg-border transition-colors',
        'group-hover:bg-muted-foreground/60',
        isResizing && 'h-full bg-primary',
      )"
    />
  </div>
</template>
