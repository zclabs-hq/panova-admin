<script setup lang="ts">
import type { AltchaWidgetElement } from 'altcha'
import { fetchPowChallenge } from '@panova/framework/service/api'
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'

/** 安全校验计算结果，`payload` 为空表示服务端未开启登录人机验证 */
interface SolvedPow {
  payload?: string
  /** 校验参数过期时间（毫秒时间戳），未开启时为正无穷 */
  expiresAt: number
}

// 登录页的自动安全校验组件：页面加载时向后端获取 ALTCHA 校验参数，用 ALTCHA 组件在后台计算，点击登录时直接取出计算结果（`powPayload`）；界面上不显示任何内容
defineOptions({ name: 'PowCaptcha' })

const { t } = useI18n()

/** 校验参数离过期不足该毫秒数时不再提交其计算结果，避免请求到达服务端时恰好过期 */
const EXPIRY_MARGIN_MS = 15_000

/** 隐藏的 ALTCHA 组件实例，计算在其 Web Worker 中进行 */
const widgetRef = useTemplateRef<AltchaWidgetElement>('widget')

// 正在进行或已完成的计算任务；被 getPayload 取走后置空，每个计算结果只提交一次
let pendingTask: Nullable<Promise<SolvedPow>> = null

/**
 * 获取新的校验参数并计算；服务端未开启验证时不生成提交数据
 *
 * @returns 计算结果与参数过期时间
 */
async function solve(): Promise<SolvedPow> {
  // 1. 向后端获取校验参数；未开启登录人机验证时没有校验参数，登录时也不提交计算结果
  const challenge = await fetchPowChallenge()

  if (!challenge) {
    return { expiresAt: Number.POSITIVE_INFINITY }
  }

  // 2. 首次计算时才加载 ALTCHA，注册 altcha-widget 自定义元素
  await import('altcha')

  // 已挂载的组件实例；登录页卸载后不再计算
  const widget = widgetRef.value

  if (!widget) {
    throw new Error(t('auth.powFailed'))
  }

  // 3. 把参数交给组件，在 Web Worker 中逐个尝试计数器，直到密钥以 keyPrefix 开头
  await widget.configure({ challenge, humanInteractionSignature: false })

  // 组件计算结果；失败（如非 HTTPS 环境、超时）时为空
  const result = await widget.verify({ minDuration: 0 })

  if (!result?.payload) {
    throw new Error(t('auth.powFailed'))
  }

  // 4. 记下校验参数的过期时间（毫秒），提交前据此判断计算结果是否还能用
  return { payload: result.payload, expiresAt: challenge.parameters.expiresAt * 1000 }
}

/**
 * 开始在后台准备下一个计算结果；失败留到 getPayload 时再抛出，这里不提示
 */
function reset() {
  pendingTask = solve()
  pendingTask.catch(() => {})
}

/**
 * 取出本次登录使用的登录安全校验数据，取出后需要调用 reset 准备下一个
 * 后台计算已失败或校验参数即将过期时重新计算一次
 *
 * @returns 登录安全校验数据；服务端未开启登录人机验证时为 undefined
 */
async function getPayload(): Promise<string | undefined> {
  // 1. 取走后台准备的计算任务并清空，同一个计算结果不会被第二次提交取到
  const task = pendingTask ?? solve()

  pendingTask = null

  // 2. 后台计算失败时现场再算一次，仍失败则抛给调用方提示
  const solved = await task.catch(() => solve())

  // 3. 校验参数离过期不足 15 秒时重新计算，避免请求到达服务端时恰好过期
  if (solved.expiresAt - Date.now() > EXPIRY_MARGIN_MS) {
    return solved.payload
  }
  return (await solve()).payload
}

onMounted(reset)

onBeforeUnmount(() => {
  pendingTask = null
  widgetRef.value?.reset()
})

defineExpose({ getPayload, reset })
</script>

<template>
  <altcha-widget ref="widget" display="invisible" auto="off" />
</template>
