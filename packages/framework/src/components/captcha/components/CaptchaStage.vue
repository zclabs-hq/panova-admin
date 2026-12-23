<script setup lang="ts">
import type { BehaviorCaptchaResult } from '@panova/framework/service/api'
import { LoaderCircle } from '@lucide/vue'
import { Skeleton } from '@panova/ui/components/ui/skeleton'

// 行为验证码背景图区域，提供加载状态及拼图、点击标记插槽
defineOptions({ name: 'CaptchaStage' })

const props = defineProps<{
  /** 当前验证码；正在加载时为空 */
  captcha: Nullable<BehaviorCaptchaResult>
  /** 正在加载或校验，期间叠加加载遮罩 */
  busy: boolean
}>()
</script>

<template>
  <div class="relative w-full overflow-hidden rounded-md bg-muted select-none">
    <template v-if="props.captcha">
      <img :src="props.captcha.backgroundImage" alt="" draggable="false" class="block h-auto w-full">
      <slot />
    </template>
    <Skeleton v-else class="aspect-5/3 w-full" />
    <div v-if="props.busy && props.captcha" class="absolute inset-0 row-center bg-background/40">
      <LoaderCircle class="size-5 text-muted-foreground motion-safe:animate-spin" aria-hidden="true" />
    </div>
  </div>
</template>
