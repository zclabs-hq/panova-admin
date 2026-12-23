<script setup lang="ts">
import type { SignaturePoint, SignatureStroke } from '../shared'
import { Eraser, Undo2 } from '@lucide/vue'
import { FormDialog } from '@panova/framework/components/form'
import { Button } from '@panova/ui/components/ui/button'
import { useResizeObserver } from '@vueuse/core'
import { computed, nextTick, shallowRef, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { SIGNATURE_EXPORT_MAX_SCALE, SIGNATURE_INK_COLOR, SIGNATURE_INK_WIDTH } from '../shared'

// 手写签名弹窗：在签写区用指针书写，可撤销一笔或清除，保存时导出透明底 PNG 交给调用方上传
defineOptions({ name: 'ProfileSignatureDialog' })

const props = defineProps<{
  /** 弹窗是否打开 */
  open: boolean
  /** 正在上传签名 */
  saving: boolean
}>()

const emit = defineEmits<{
  /** 弹窗开关的目标状态 */
  'update:open': [value: boolean]
  /** 导出的透明底 PNG */
  'save': [blob: Blob]
}>()

const { t } = useI18n()

/** 签写区外框，用来量取画布尺寸 */
const padRef = useTemplateRef<HTMLElement>('pad')

const canvasRef = useTemplateRef<HTMLCanvasElement>('canvas')

/** 已完成的笔迹，按书写顺序排列 */
const strokes = shallowRef<SignatureStroke[]>([])

/** 正在书写的一笔，抬起后并入已完成的笔迹 */
let currentStroke: Nullable<SignatureStroke> = null

/** 正在书写的指针，忽略同时按下的其他手指 */
let activePointerId: Nullable<number> = null

/** 签写区的显示尺寸 */
const padSize = shallowRef({ width: 0, height: 0 })

/** 还没有任何笔迹时不能保存 */
const empty = computed(() => strokes.value.length === 0)

/**
 * 在画布上按顺序画出笔迹，单点的笔画画成圆点
 *
 * @param context 已按像素倍率缩放的绘图上下文
 * @param list 要画的笔迹
 */
function drawStrokes(context: CanvasRenderingContext2D, list: readonly SignatureStroke[]) {
  // 1. 配置画笔颜色、线宽与圆角端点
  context.strokeStyle = SIGNATURE_INK_COLOR
  context.fillStyle = SIGNATURE_INK_COLOR
  context.lineWidth = SIGNATURE_INK_WIDTH
  context.lineCap = 'round'
  context.lineJoin = 'round'

  // 2. 逐笔绘制轨迹，单点按实心圆点落墨，多点连线描边
  for (const stroke of list) {
    const first = stroke[0]

    if (!first)
      continue
    context.beginPath()
    if (stroke.length === 1) {
      context.arc(first.x, first.y, SIGNATURE_INK_WIDTH / 2, 0, Math.PI * 2)
      context.fill()
      continue
    }
    context.moveTo(first.x, first.y)
    for (const point of stroke.slice(1))
      context.lineTo(point.x, point.y)
    context.stroke()
  }
}

/** 清空画布后重画全部笔迹，包括正在书写的一笔 */
function redraw() {
  const canvas = canvasRef.value

  const context = canvas?.getContext('2d')

  if (!canvas || !context)
    return

  const ratio = window.devicePixelRatio || 1

  context.setTransform(ratio, 0, 0, ratio, 0, 0)
  context.clearRect(0, 0, padSize.value.width, padSize.value.height)
  drawStrokes(context, strokes.value)
  if (currentStroke)
    drawStrokes(context, [currentStroke])
}

/** 按签写区的显示尺寸和像素倍率设置画布分辨率 */
function resizeCanvas() {
  const canvas = canvasRef.value

  const pad = padRef.value

  if (!canvas || !pad)
    return

  const ratio = window.devicePixelRatio || 1

  padSize.value = { width: pad.clientWidth, height: pad.clientHeight }
  canvas.width = Math.round(pad.clientWidth * ratio)
  canvas.height = Math.round(pad.clientHeight * ratio)
  redraw()
}

/**
 * 取指针在签写区内的坐标
 *
 * @param event 指针事件
 * @returns 相对签写区左上角的坐标
 */
function toPoint(event: PointerEvent): SignaturePoint {
  // 画布在视口中的位置；合并采样没有 currentTarget，统一按画布元素计算
  const rect = canvasRef.value?.getBoundingClientRect()

  return { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) }
}

/**
 * 按下时开始新的一笔，并捕获指针，划出签写区后仍能连续书写
 *
 * @param event 指针事件
 */
function handlePointerDown(event: PointerEvent) {
  const canvas = canvasRef.value

  if (activePointerId !== null || props.saving || !canvas)
    return

  activePointerId = event.pointerId
  canvas.setPointerCapture(event.pointerId)
  currentStroke = [
    toPoint(event),
  ]
  redraw()
}

/**
 * 移动时追加采样点；合并事件能补上高刷新率下丢失的点
 *
 * @param event 指针事件
 */
function handlePointerMove(event: PointerEvent) {
  if (event.pointerId !== activePointerId || !currentStroke)
    return

  const samples = event.getCoalescedEvents?.() ?? []

  if (samples.length === 0)
    currentStroke.push(toPoint(event))
  for (const sample of samples)
    currentStroke.push(toPoint(sample))
  redraw()
}

/**
 * 抬起或取消时结束这一笔
 *
 * @param event 指针事件
 */
function handlePointerUp(event: PointerEvent) {
  if (event.pointerId !== activePointerId)
    return
  activePointerId = null
  if (currentStroke)
    strokes.value = [...strokes.value, currentStroke]
  currentStroke = null
  redraw()
}

/** 撤销最后一笔 */
function undoStroke() {
  strokes.value = strokes.value.slice(0, -1)
  redraw()
}

/** 清除全部笔迹 */
function clearStrokes() {
  strokes.value = []
  currentStroke = null
  activePointerId = null
  redraw()
}

/** 在离屏画布上按导出倍率重画笔迹，导出透明底 PNG */
function exportSignature() {
  if (empty.value || props.saving)
    return

  // 1. 按设备像素比创建离屏高分画布并重绘全部笔画
  const scale = Math.min(window.devicePixelRatio || 1, SIGNATURE_EXPORT_MAX_SCALE)

  const exportCanvas = document.createElement('canvas')

  exportCanvas.width = Math.round(padSize.value.width * scale)
  exportCanvas.height = Math.round(padSize.value.height * scale)

  const context = exportCanvas.getContext('2d')

  if (!context)
    return
  context.scale(scale, scale)
  drawStrokes(context, strokes.value)

  // 2. 导出透明底 PNG 二进制并提交保存
  exportCanvas.toBlob((blob) => {
    if (blob)
      emit('save', blob)
  }, 'image/png')
}

// 每次打开都从空白开始，等弹窗渲染后再量取签写区尺寸
watch(() => props.open, async (open) => {
  if (!open)
    return
  strokes.value = []
  currentStroke = null
  activePointerId = null
  await nextTick()
  resizeCanvas()
})

// 弹窗宽度随窗口变化时同步画布分辨率，已写的笔迹按原坐标重画
useResizeObserver(padRef, resizeCanvas)
</script>

<template>
  <FormDialog
    :open="props.open"
    :title="t('page.profile.signature.dialogTitle')"
    :ok-text="t('page.profile.signature.save')"
    :loading="props.saving"
    :ok-disabled="empty"
    :auto-focus="false"
    @update:open="emit('update:open', $event)"
    @submit="exportSignature"
  >
    <div class="col gap-tight">
      <!-- 签写区：虚线框和基线只用于引导书写，不进入导出的图片 -->
      <div ref="pad" class="relative h-48 overflow-hidden rounded-md border border-dashed border-input bg-background">
        <span aria-hidden="true" class="pointer-events-none absolute inset-x-shell bottom-shell border-t border-dashed border-border" />
        <span
          v-if="empty"
          aria-hidden="true"
          class="pointer-events-none absolute inset-0 row-center text-description-muted"
        >
          {{ t('page.profile.signature.padPlaceholder') }}
        </span>
        <canvas
          ref="canvas"
          role="img"
          :aria-label="t('page.profile.signature.padLabel')"
          class="absolute inset-0 size-full cursor-crosshair touch-none"
          @pointerdown="handlePointerDown"
          @pointermove="handlePointerMove"
          @pointerup="handlePointerUp"
          @pointercancel="handlePointerUp"
        />
      </div>
      <div class="row gap-tight">
        <Button type="button" variant="ghost" size="sm" :disabled="empty || props.saving" @click="undoStroke">
          <Undo2 class="size-4" />
          {{ t('page.profile.signature.undo') }}
        </Button>
        <Button type="button" variant="ghost" size="sm" :disabled="empty || props.saving" @click="clearStrokes">
          <Eraser class="size-4" />
          {{ t('common.clear') }}
        </Button>
      </div>
    </div>
  </FormDialog>
</template>
