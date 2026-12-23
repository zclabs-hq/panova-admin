<script setup lang="ts">
import type { BehaviorCaptchaResult, BehaviorCaptchaTrackParams, BehaviorCaptchaTrackPoint } from '@panova/framework/service/api'
import { RotateCcw } from '@lucide/vue'
import { Button } from '@panova/ui/components/ui/button'
import { Skeleton } from '@panova/ui/components/ui/skeleton'
import { unrefElement } from '@vueuse/core'
import { computed, shallowRef, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import CaptchaStage from './CaptchaStage.vue'
import CaptchaToolbar from './CaptchaToolbar.vue'

/** 点击位置的标记，按背景图宽高的百分比定位，图片缩放时标记随之移动 */
interface ClickMarker {
  left: number
  top: number
}

// 文字点选验证码，按提示顺序记录点击并自动提交，题目获取与校验由外层处理
defineOptions({ name: 'ClickCaptcha' })

const props = defineProps<{
  /** 当前验证码；正在加载时为空 */
  captcha: Nullable<BehaviorCaptchaResult>
  /** 正在加载或校验，期间不能点击 */
  busy: boolean
}>()

const emit = defineEmits<{
  /** 点够字数，提交本次点击记录 */
  submit: [track: BehaviorCaptchaTrackParams]
  /** 换一张验证码 */
  refresh: []
}>()

const { t } = useI18n()

/** 背景图区域，点击坐标以它的渲染尺寸为准 */
const stageRef = useTemplateRef<InstanceType<typeof CaptchaStage>>('stage')

/** 已点击位置的标记，按点击顺序编号 */
const markers = shallowRef<ClickMarker[]>([])

/** 本题需要点击的字数；后端未返回时视为不可点击 */
const clickCount = computed(() => props.captcha?.clickCount ?? 0)

// 第一次点击的时间和已记录的点击只在一题内使用，不需要响应式
let startTime = 0
let points: BehaviorCaptchaTrackPoint[] = []

// 换了新验证码时清空已点击的位置
watch(() => props.captcha?.id, resetClicks)

/** 清空已点击的位置，从第一个字重新点 */
function resetClicks() {
  startTime = 0
  points = []
  markers.value = []
}

/**
 * 点击背景图：记录点击位置和时间，点够字数后提交
 *
 * @param event 点击事件
 */
function handleStageClick(event: MouseEvent) {
  const rect = unrefElement(stageRef)?.getBoundingClientRect()

  if (props.busy || !rect || clickCount.value === 0 || points.length >= clickCount.value) {
    return
  }

  // 1. 记录点击处在背景图内的坐标；时间从第一次点击开始计
  const now = Date.now()

  const x = event.clientX - rect.left

  const y = event.clientY - rect.top

  if (points.length === 0) {
    startTime = now
  }
  points.push({
    x,
    y,
    t: now - startTime,
    type: 'CLICK',
  })
  markers.value = [
    ...markers.value,
    { left: x / rect.width * 100, top: y / rect.height * 100 },
  ]

  // 2. 点够字数后提交；宽高传背景图的渲染尺寸，服务端按它换算点击比例
  if (points.length === clickCount.value) {
    emit('submit', {
      bgImageWidth: Math.round(rect.width),
      bgImageHeight: Math.round(rect.height),
      startTime,
      stopTime: now,
      trackList: points,
    })
  }
}
</script>

<template>
  <div class="col gap-base">
    <!-- 提示图：要按顺序点击的字；图片是透明底的深色字，深色主题下也垫白底才看得清 -->
    <div class="row h-control gap-tight text-description-muted">
      <span>{{ t('auth.captchaClickHint') }}</span>
      <img
        v-if="props.captcha?.templateImage"
        :src="props.captcha.templateImage"
        alt=""
        draggable="false"
        class="h-full w-auto rounded-sm bg-white select-none"
      >
      <Skeleton v-else class="h-full w-28" />
    </div>

    <!-- 背景图：点击处显示序号 -->
    <CaptchaStage ref="stage" :captcha="props.captcha" :busy="props.busy" class="cursor-pointer" @click="handleStageClick">
      <span
        v-for="(marker, index) in markers"
        :key="index"
        class="pointer-events-none absolute row-center size-6 -translate-1/2 rounded-full bg-primary text-xs font-semibold text-primary-foreground ring-2 ring-background"
        :style="{ left: `${marker.left}%`, top: `${marker.top}%` }"
      >
        {{ index + 1 }}
      </span>
    </CaptchaStage>

    <CaptchaToolbar :busy="props.busy" @refresh="emit('refresh')">
      <Button type="button" variant="ghost" size="sm" :disabled="props.busy || markers.length === 0" @click="resetClicks">
        <RotateCcw class="size-4" aria-hidden="true" />
        {{ t('auth.captchaClickReset') }}
      </Button>
    </CaptchaToolbar>
  </div>
</template>
