<script setup lang="ts">
import type { ButtonVariants } from '@panova/ui/components/ui/button'
import type { HTMLAttributes } from 'vue'
import { LoaderCircle } from '@lucide/vue'
import { Button } from '@panova/ui/components/ui/button'

// 带执行状态的文字按钮：执行中把前置图标换成转圈并禁止点击，转圈与文字的间距由按钮自身的 gap 决定
defineOptions({ name: 'LoadingButton' })

const props = withDefaults(defineProps<{
  /** 执行中显示转圈并禁止重复点击 */
  loading?: boolean
  /** 不在执行中也要禁止点击时传入，如表单未修改 */
  disabled?: boolean
  /** 按钮视觉变体 */
  variant?: ButtonVariants['variant']
  /** 按钮尺寸 */
  size?: ButtonVariants['size']
  /** 原生按钮类型，提交表单时传 submit */
  type?: 'button' | 'submit'
  /** 追加到按钮的样式类 */
  class?: HTMLAttributes['class']
}>(), {
  loading: false,
  disabled: false,
  size: 'sm',
  type: 'button',
})

/** 前置图标和按钮文字 */
defineSlots<{
  /** 前置图标，执行中被转圈替换 */
  icon?: () => unknown
  /** 按钮文字 */
  default?: () => unknown
}>()
</script>

<template>
  <Button
    :type="props.type"
    :variant="props.variant"
    :size="props.size"
    :class="props.class"
    :disabled="props.disabled || props.loading"
    :aria-busy="props.loading ? true : undefined"
  >
    <LoaderCircle v-if="props.loading" aria-hidden="true" class="motion-safe:animate-spin" />
    <slot v-else name="icon" />
    <slot />
  </Button>
</template>
