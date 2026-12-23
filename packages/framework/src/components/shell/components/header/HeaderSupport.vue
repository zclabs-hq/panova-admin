<script setup lang="ts">
import type { TourDefinition, TourId } from '@panova/framework/components/tour'
import { BookOpen, CircleQuestionMark } from '@lucide/vue'
import { useTour } from '@panova/framework/components/tour'
import { appEnv } from '@panova/framework/config/env'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { HoverDropdownMenu } from '@panova/ui/components/ui-ext/hover-dropdown-menu'
import { Button } from '@panova/ui/components/ui/button'
import { DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from '@panova/ui/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@panova/ui/components/ui/tooltip'
import { shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'

// 问号展开导览菜单，书本图标在新标签页打开文档站
defineOptions({ name: 'HeaderSupport' })

const { t } = useI18n()

/** 导览统一由外壳提供，菜单只负责列出和启动 */
const { listTours, startTour } = useTour()

/** 任何页面都能看的导览 */
const globalTours = shallowRef<TourDefinition[]>([])

/** 当前页面有对应区域的导览 */
const pageTours = shallowRef<TourDefinition[]>([])

/** 构建时由 VITE_APP_DOCS_URL 指定，开发与生产各自在环境文件中配置 */
const docsUrl = appEnv.VITE_APP_DOCS_URL

/**
 * 菜单打开时按当前页面和权限重新列出导览
 *
 * @param open 菜单是否打开
 */
function handleOpenChange(open: boolean) {
  if (!open)
    return

  const groups = listTours()

  globalTours.value = groups.global
  pageTours.value = groups.page
}

/**
 * 启动选中的导览
 *
 * @param id 导览编号
 */
function handleStartTour(id: TourId) {
  void startTour(id)
}
</script>

<template>
  <!-- 导览菜单：上面是全局导览，下面是本页可用的导览，各自独立，选哪条只走哪条 -->
  <HoverDropdownMenu class="w-44 rounded-lg" side="bottom" align="end" :side-offset="0" arrow @update:open="handleOpenChange">
    <template #trigger>
      <ActionIconButton
        :label="t('shell.tour.menu')"
        :tooltip="false"
        :tight="false"
        class="text-muted-foreground"
      >
        <CircleQuestionMark aria-hidden="true" />
      </ActionIconButton>
    </template>
    <DropdownMenuItem v-for="tour in globalTours" :key="tour.id" @select="handleStartTour(tour.id)">
      <component :is="tour.icon" class="size-4" />
      {{ t(tour.titleKey) }}
    </DropdownMenuItem>
    <template v-if="pageTours.length">
      <DropdownMenuSeparator />
      <DropdownMenuLabel>{{ t('shell.tour.pageGroup') }}</DropdownMenuLabel>
      <DropdownMenuItem v-for="tour in pageTours" :key="tour.id" @select="handleStartTour(tour.id)">
        <component :is="tour.icon" class="size-4" />
        {{ t(tour.titleKey) }}
      </DropdownMenuItem>
    </template>
  </HoverDropdownMenu>
  <Tooltip v-if="docsUrl">
    <TooltipTrigger as-child>
      <Button
        as="a"
        :href="docsUrl"
        target="_blank"
        rel="noopener noreferrer"
        variant="ghost"
        size="icon"
        class="size-control text-muted-foreground"
        :aria-label="t('shell.header.help')"
      >
        <BookOpen class="size-4" aria-hidden="true" />
      </Button>
    </TooltipTrigger>
    <TooltipContent side="bottom">
      {{ t('shell.header.help') }}
    </TooltipContent>
  </Tooltip>
</template>
