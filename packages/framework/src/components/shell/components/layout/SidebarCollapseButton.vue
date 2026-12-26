<script setup lang="ts">
import { TOUR_ANCHOR } from '@panova/framework/constants/tour'
import { SidebarTrigger, useSidebar } from '@panova/ui/components/ui/sidebar'
import { Tooltip, TooltipContent, TooltipTrigger } from '@panova/ui/components/ui/tooltip'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 侧栏折叠按钮：顶栏、图标栏和侧栏标题行共用，提示随展开状态切换；移动端控制侧栏抽屉
defineOptions({ name: 'SidebarCollapseButton' })

const props = withDefaults(defineProps<{
  /** 提示弹出的方向：顶栏里向下，侧栏里向右 */
  tooltipSide?: 'bottom' | 'right'
}>(), {
  tooltipSide: 'bottom',
})

const { t } = useI18n()

/** 移动端和桌面端分别读取侧栏展开状态 */
const { isMobile, open, openMobile } = useSidebar()

/** 根据当前设备和侧栏状态切换展开、收起提示 */
const tip = computed(() => {
  const expanded = isMobile.value ? openMobile.value : open.value

  return expanded
    ? t('shell.sidebar.collapse')
    : t('shell.sidebar.expand')
})
</script>

<template>
  <Tooltip>
    <TooltipTrigger as-child>
      <SidebarTrigger :aria-label="tip" :data-tour="isMobile ? TOUR_ANCHOR.MOBILE_MENU : undefined" class="size-control" />
    </TooltipTrigger>
    <TooltipContent :side="props.tooltipSide">
      {{ tip }}
    </TooltipContent>
  </Tooltip>
</template>
