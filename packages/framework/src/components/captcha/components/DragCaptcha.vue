<script setup lang="ts">
import type { BehaviorCaptchaResult, BehaviorCaptchaTrackParams, BehaviorCaptchaTrackPoint } from '@panova/framework/service/api'
import { ChevronsRight } from '@lucide/vue'
import { LOGIN_CAPTCHA_TYPE } from '@panova/framework/enums'
import { PlainButton } from '@panova/ui/components/ui-ext/plain-button'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useElementSize } from '@vueuse/core'
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import CaptchaStage from './CaptchaStage.vue'
import CaptchaToolbar from './CaptchaToolbar.vue'

/** 本次拖动的起点：按下时的指针坐标和时间 */
interface DragOrigin {
  clientX: number
  clientY: number
  time: number
}

// 拖动验证码，支持滑块、旋转和拼接，题目获取与校验由外层处理
defineOptions({ name: 'DragCaptcha' })

const props = defineProps<{
  /** 当前验证码；正在加载时为空 */
  captcha: Nullable<BehaviorCaptchaResult>
  /** 正在加载或校验，期间不能拖动 */
  busy: boolean
}>()

const emit = defineEmits<{
  /** 松开滑块，提交本次拖动轨迹 */
  submit: [track: BehaviorCaptchaTrackParams]
  /** 换一张验证码 */
  refresh: []
}>()

/** 后端接受的轨迹点上限；超出后不再记录移动点，留一个位置给松开事件 */
const MAX_TRACK_POINTS = 2000

/** 旋转和拼接没有拼图块，拖动按钮使用固定宽度（像素） */
const HANDLE_WIDTH = 40

/** 松开时横向位移小于该值（像素）视为误触，滑块回到起点，不提交、不消耗验证码 */
const MIN_DRAG_DISTANCE = 5

const { t } = useI18n()

/** 背景图区域，轨迹坐标和图片缩放都以它的渲染尺寸为准 */
const stageRef = useTemplateRef<InstanceType<typeof CaptchaStage>>('stage')

/** 背景图区域的渲染宽高；滑轨与它同宽 */
const { width: stageWidth, height: stageHeight } = useElementSize(stageRef)

/** 背景图的渲染宽度与原图宽度之比，原图像素乘以它得到页面上的像素 */
const scale = computed(() => props.captcha
  ? stageWidth.value / props.captcha.backgroundImageWidth
  : 0)

/** 拖动按钮宽度：滑块与拼图块同宽，旋转和拼接用固定宽度 */
const handleWidth = computed(() => props.captcha?.type === LOGIN_CAPTCHA_TYPE.SLIDER
  ? props.captcha.templateImageWidth * scale.value
  : HANDLE_WIDTH)

/** 拖动按钮最多能向右移动的距离 */
const maxOffset = computed(() => Math.max(stageWidth.value - handleWidth.value, 0))

/**
 * 服务端换算比例用的参照宽度；滑块和拼接的画面位移就是滑块位移，以背景图宽度为参照；
 * 旋转的角度按滑块在滑轨上的进度计算，以可拖动距离为参照，这样滑到最右正好转满一圈
 */
const referenceWidth = computed(() => props.captcha?.type === LOGIN_CAPTCHA_TYPE.ROTATE
  ? maxOffset.value
  : stageWidth.value)

/** 拖动按钮当前的横向位移 */
const offset = ref(0)

/** 旋转图片的位置和角度：水平居中、与背景图等高，角度随滑块进度从 0 到 360 度 */
const rotateStyle = computed(() => {
  if (!props.captcha) {
    return {}
  }

  const widthRatio = props.captcha.templateImageWidth / props.captcha.backgroundImageWidth

  const degree = maxOffset.value > 0
    ? offset.value / maxOffset.value * 360
    : 0

  return {
    left: `${(1 - widthRatio) / 2 * 100}%`,
    width: `${widthRatio * 100}%`,
    transform: `rotate(${degree}deg)`,
  }
})

/** 拼接的上半部分：高度取被错开部分的比例，背景随滑块横向平移，超出部分从另一侧循环补上 */
const concatStyle = computed(() => {
  if (!props.captcha?.concatTopHeight) {
    return {}
  }
  return {
    height: `${props.captcha.concatTopHeight / props.captcha.backgroundImageHeight * 100}%`,
    backgroundImage: `url(${props.captcha.backgroundImage})`,
    backgroundPositionX: `${offset.value}px`,
  }
})

/** 滑轨上的操作提示，按类型说明要拖到什么状态 */
const hint = computed(() => {
  switch (props.captcha?.type) {
    case LOGIN_CAPTCHA_TYPE.ROTATE:
      return t('auth.captchaRotateHint')
    case LOGIN_CAPTCHA_TYPE.CONCAT:
      return t('auth.captchaConcatHint')
    default:
      return t('auth.captchaSliderHint')
  }
})

/** 是否正在拖动，拖动期间隐藏提示文字 */
const { state: isDragging, setTrue: startDragging, setFalse: stopDragging } = useBoolean()

// 拖动起点和已采集的轨迹只在一次拖动内使用，不需要响应式
let origin: Nullable<DragOrigin> = null
let points: BehaviorCaptchaTrackPoint[] = []

// 换了新验证码时回到起点
watch(() => props.captcha?.id, resetDrag)

/** 丢弃当前拖动，滑块回到起点 */
function resetDrag() {
  origin = null
  points = []
  offset.value = 0
  stopDragging()
}

/**
 * 把指针位置换算为相对按下位置的轨迹点；横向位移限制在可拖动范围内
 *
 * @param event 指针事件
 * @param type 事件类型
 * @param start 本次拖动的起点
 * @returns 轨迹点
 */
function toTrackPoint(event: PointerEvent, type: BehaviorCaptchaTrackPoint['type'], start: DragOrigin): BehaviorCaptchaTrackPoint {
  return {
    x: Math.min(Math.max(event.clientX - start.clientX, 0), maxOffset.value),
    y: event.clientY - start.clientY,
    t: Date.now() - start.time,
    type,
  }
}

/**
 * 按下拖动按钮：捕获指针并记录起点
 *
 * @param event 指针事件
 */
function handlePointerDown(event: PointerEvent) {
  if (props.busy || !props.captcha || origin) {
    return
  }

  // 1. 锁定指针捕获，确保指针拖出滑块范围后仍能持续接收移动事件
  const handle = event.currentTarget

  if (!(handle instanceof HTMLElement)) {
    return
  }

  handle.setPointerCapture(event.pointerId)

  // 2. 记录拖拽起点坐标与初始采样点并进入拖拽状态
  origin = {
    clientX: event.clientX,
    clientY: event.clientY,
    time: Date.now(),
  }
  points = [
    { x: 0, y: 0, t: 0, type: 'DOWN' },
  ]
  startDragging()
}

/**
 * 拖动中：更新画面并记录轨迹点
 *
 * @param event 指针事件
 */
function handlePointerMove(event: PointerEvent) {
  if (!origin) {
    return
  }

  const point = toTrackPoint(event, 'MOVE', origin)

  offset.value = point.x
  if (points.length < MAX_TRACK_POINTS - 1) {
    points.push(point)
  }
}

/**
 * 松开拖动按钮：补上松开点并提交整条轨迹，画面停在松开位置等待校验结果；几乎没拖动时按误触处理
 *
 * @param event 指针事件
 */
function handlePointerUp(event: PointerEvent) {
  if (!origin) {
    return
  }

  // 1. 只是轻点或按下后没拖动：滑块回到起点，不提交，这张验证码还能继续用
  const point = toTrackPoint(event, 'UP', origin)

  if (point.x < MIN_DRAG_DISTANCE) {
    resetDrag()
    return
  }

  // 2. 补上松开点，画面停在松开位置，等外层返回校验结果
  const startTime = origin.time

  offset.value = point.x
  points.push(point)

  // 3. 提交整条轨迹；宽度传参照宽度，服务端用松开时的位移除以它得到比例，高度传背景图的渲染高度
  emit('submit', {
    bgImageWidth: Math.round(referenceWidth.value),
    bgImageHeight: Math.round(stageHeight.value),
    startTime,
    stopTime: startTime + point.t,
    trackList: points,
  })

  // 4. 结束本次拖动，等待下一次按下
  origin = null
  points = []
  stopDragging()
}
</script>

<template>
  <div class="col gap-base">
    <!-- 背景图和随滑块变化的部分；禁止触摸手势，避免拖动时页面跟着滚动 -->
    <CaptchaStage ref="stage" :captcha="props.captcha" :busy="props.busy" class="touch-none">
      <template v-if="props.captcha">
        <img
          v-if="props.captcha.type === LOGIN_CAPTCHA_TYPE.SLIDER && props.captcha.templateImage"
          :src="props.captcha.templateImage"
          alt=""
          draggable="false"
          class="absolute inset-y-0 left-0 h-full max-w-none"
          :style="{ width: `${handleWidth}px`, transform: `translateX(${offset}px)` }"
        >
        <img
          v-else-if="props.captcha.type === LOGIN_CAPTCHA_TYPE.ROTATE && props.captcha.templateImage"
          :src="props.captcha.templateImage"
          alt=""
          draggable="false"
          class="absolute inset-y-0 h-full max-w-none"
          :style="rotateStyle"
        >
        <div
          v-else-if="props.captcha.type === LOGIN_CAPTCHA_TYPE.CONCAT"
          class="absolute inset-x-0 top-0 bg-size-[100%_auto] bg-repeat-x"
          :style="concatStyle"
        />
      </template>
    </CaptchaStage>

    <!-- 滑轨：按钮跟手移动，已拖过的部分高亮；拖动按钮要捕获指针并按像素定宽，用 PlainButton 去掉按钮默认尺寸 -->
    <div class="relative h-10 touch-none overflow-hidden rounded-md border bg-muted/50 select-none">
      <div class="absolute inset-y-0 left-0 bg-primary/10" :style="{ width: `${offset + handleWidth}px` }" />
      <span
        v-if="!isDragging && offset === 0"
        class="absolute inset-0 row-center text-caption-muted"
      >
        {{ hint }}
      </span>
      <PlainButton
        class="absolute inset-y-0 left-0 row-center cursor-grab touch-none rounded-md bg-primary text-primary-foreground active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-50"
        :style="{ width: `${handleWidth}px`, transform: `translateX(${offset}px)` }"
        :disabled="props.busy || !props.captcha"
        :aria-label="hint"
        @pointerdown="handlePointerDown"
        @pointermove="handlePointerMove"
        @pointerup="handlePointerUp"
        @pointercancel="resetDrag"
      >
        <ChevronsRight class="size-4" aria-hidden="true" />
      </PlainButton>
    </div>

    <CaptchaToolbar :busy="props.busy" @refresh="emit('refresh')" />
  </div>
</template>
