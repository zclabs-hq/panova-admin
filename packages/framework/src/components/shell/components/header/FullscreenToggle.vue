<script setup lang="ts">
import { Maximize, Minimize } from '@lucide/vue'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@panova/ui/components/ui/tooltip'
import { useFullscreen } from '@vueuse/core'
import { useI18n } from 'vue-i18n'

// 全屏切换按钮
defineOptions({ name: 'FullscreenToggle' })

const { t } = useI18n()

/** 不传目标时作用于整个文档根节点 */
const { isFullscreen, toggle } = useFullscreen()

/**
 * 判断是否为可以忽略的全屏错误，浏览器拒绝或用户中途取消时不需要提示
 * @param error 切换全屏时抛出的错误
 */
function isBenignFullscreenError(error: unknown): boolean {
  return error instanceof DOMException
    && (error.name === 'NotAllowedError' || error.name === 'AbortError')
}

/** 切换整个页面的浏览器全屏状态 */
async function handleToggleFullscreen() {
  try {
    await toggle()
  }
  catch (error) {
    if (!isBenignFullscreenError(error))
      console.warn('[全屏] 切换未完成', error)
  }
}
</script>

<template>
  <!-- 全屏切换：进入或退出全屏时同步更新 tooltip -->
  <Tooltip>
    <TooltipTrigger as-child>
      <ActionIconButton
        :label="isFullscreen ? t('common.exitFullscreen') : t('common.enterFullscreen')"
        :tooltip="false"
        :tight="false"
        @click="handleToggleFullscreen"
      >
        <Minimize v-if="isFullscreen" aria-hidden="true" />
        <Maximize v-else aria-hidden="true" />
      </ActionIconButton>
    </TooltipTrigger>
    <TooltipContent side="bottom">
      {{ isFullscreen ? t('common.exitFullscreen') : t('common.enterFullscreen') }}
    </TooltipContent>
  </Tooltip>
</template>
