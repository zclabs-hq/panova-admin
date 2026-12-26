<script setup lang="ts">
import type { BehaviorCaptchaResult, BehaviorCaptchaTrackParams } from '@panova/framework/service/api'
import { LOGIN_CAPTCHA_TYPE } from '@panova/framework/enums'
import { fetchBehaviorCaptcha, fetchVerifyBehaviorCaptcha } from '@panova/framework/service/api'
import { BizError } from '@panova/framework/service/request-error'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@panova/ui/components/ui-ext/dialog'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useMediaQuery } from '@vueuse/core'
import { computed, onBeforeUnmount, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import ClickCaptcha from './ClickCaptcha.vue'
import DragCaptcha from './DragCaptcha.vue'

// 登录行为验证弹窗，按后端题型收集轨迹并返回账号专用的通行令牌
defineOptions({ name: 'BehaviorCaptchaDialog' })

const { t } = useI18n()

/** 主要输入设备是否为触屏（手机、平板），后端按它选择移动端或 PC 端启用的验证码类型 */
const isCoarsePointer = useMediaQuery('(pointer: coarse)')

/** 弹窗是否打开 */
const { state: isOpen, setTrue: showDialog, setFalse: hideDialog } = useBoolean()

/** 正在获取或校验验证码，期间不能操作 */
const { state: isBusy, setTrue: startBusy, setFalse: stopBusy } = useBoolean()

/** 当前显示的验证码；正在获取时为空 */
const captcha = shallowRef<Nullable<BehaviorCaptchaResult>>(null)

// 本次验证对应的账号和结果回调，弹窗关闭或验证通过后清空
let account = ''
let settle: Nullable<(captchaToken: string | undefined) => void> = null

/** 弹窗开关；用户关闭弹窗视为放弃验证 */
const open = computed({
  get: () => isOpen.value,
  set: (value) => {
    if (!value) {
      finish()
    }
  },
})

// 弹窗打开期间禁止页面横向越界滚动，避免拖动滑块时触发浏览器的前进后退
watch(isOpen, value => document.documentElement.classList.toggle('overscroll-x-none', value))
onBeforeUnmount(() => document.documentElement.classList.remove('overscroll-x-none'))

/**
 * 打开弹窗并等待用户完成验证
 *
 * @param loginAccount 要登录的账号，通行令牌只对它有效
 * @returns 通行令牌；用户关闭弹窗时为 undefined
 */
function verify(loginAccount: string): Promise<string | undefined> {
  // 1. 结束上一次等待，避免重复打开弹窗后旧调用一直挂起
  settle?.(undefined)

  // 2. 绑定本次账号并获取题目，结果由 finish 交回调用方
  account = loginAccount
  showDialog()
  void loadCaptcha()
  return new Promise((fulfill) => {
    settle = fulfill
  })
}

/**
 * 结束本次验证：关闭弹窗并把结果交给调用方
 *
 * @param captchaToken 通行令牌；放弃验证时不传
 */
function finish(captchaToken?: string) {
  // 本次验证的结果回调，取出后立即清空，保证只回调一次
  const callback = settle

  settle = null
  hideDialog()
  captcha.value = null
  callback?.(captchaToken)
}

/**
 * 使用后端返回的业务错误提示，其他异常使用默认提示
 *
 * @param error 请求异常
 * @param fallback 默认提示
 * @returns 提示文案
 */
function toErrorMessage(error: unknown, fallback: string): string {
  return error instanceof BizError
    ? error.message
    : fallback
}

/** 获取一张新的验证码；弹窗已关闭时丢弃结果 */
async function loadCaptcha() {
  // 1. 清除旧题并暂停操作，避免把上一题的轨迹提交给新题
  captcha.value = null
  startBusy()
  try {
    const next = await fetchBehaviorCaptcha(isCoarsePointer.value)

    // 2. 弹窗仍打开时才显示新题，关闭后的返回结果直接丢弃
    if (isOpen.value) {
      captcha.value = next
    }
  }
  catch (error) {
    toast.error(toErrorMessage(error, t('auth.captchaLoadFailed')))
  }
  finally {
    stopBusy()
  }
}

/**
 * 提交拖动轨迹或点击记录：通过后结束验证，未通过时提示原因并换一张
 *
 * @param track 本次操作轨迹
 */
async function submitTrack(track: BehaviorCaptchaTrackParams) {
  const current = captcha.value

  if (!current) {
    return
  }
  startBusy()
  try {
    // 1. 提交轨迹，通过后取得只对当前账号有效的通行令牌并结束验证
    const { captchaToken } = await fetchVerifyBehaviorCaptcha({ id: current.id, account, track })

    finish(captchaToken)
  }
  catch (error) {
    // 2. 未通过或已过期：验证码提交一次就作废，提示原因后换一张新的；用户已关闭弹窗时不再获取
    toast.error(toErrorMessage(error, t('auth.captchaFailed')))
    if (isOpen.value) {
      await loadCaptcha()
    }
  }
  finally {
    stopBusy()
  }
}

defineExpose({ verify })
</script>

<template>
  <!-- 登录行为验证：按题型拖动滑块或依次点击汉字，通过后自动继续登录 -->
  <Dialog v-model:open="open">
    <DialogContent class="dialog-close-trigger max-w-viewport-shell p-base sm:max-w-sm">
      <DialogHeader class="gap-tight text-left">
        <DialogTitle class="text-lg leading-snug">
          {{ t('auth.captchaTitle') }}
        </DialogTitle>
        <DialogDescription class="text-sm">
          {{ t('auth.captchaDescription') }}
        </DialogDescription>
      </DialogHeader>
      <ClickCaptcha
        v-if="captcha?.type === LOGIN_CAPTCHA_TYPE.WORD_IMAGE_CLICK"
        :captcha="captcha"
        :busy="isBusy"
        @submit="submitTrack"
        @refresh="loadCaptcha"
      />
      <DragCaptcha v-else :captcha="captcha" :busy="isBusy" @submit="submitTrack" @refresh="loadCaptcha" />
    </DialogContent>
  </Dialog>
</template>
