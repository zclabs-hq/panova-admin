<script setup lang="ts">
import { Search } from '@lucide/vue'
import { TOUR_ANCHOR } from '@panova/framework/constants/tour'
import { useAppStore } from '@panova/framework/stores/app'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { Button } from '@panova/ui/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@panova/ui/components/ui/tooltip'
import { useViewport } from '@panova/utils/composables/useViewport'
import { useI18n } from 'vue-i18n'

// 搜索触发按钮
defineOptions({ name: 'SearchTrigger' })

const props = withDefaults(defineProps<{
  /** 桌面端也只显示图标按钮，把宽度让给横排菜单 */
  iconOnly?: boolean
}>(), {
  iconOnly: false,
})

const { t } = useI18n()

/** 点击顶栏搜索入口切换命令菜单 */
const appStore = useAppStore()

/** 移动端收成图标按钮，与侧栏抽屉使用同一断点 */
const { isMobile } = useViewport()
</script>

<template>
  <!-- 移动端或顶栏有横排菜单时：与帮助、通知同款的无边框图标按钮，给面包屑或菜单让出宽度 -->
  <Tooltip v-if="isMobile || props.iconOnly">
    <TooltipTrigger as-child>
      <ActionIconButton
        :data-tour="TOUR_ANCHOR.MENU_SEARCH"
        :label="t('common.searchPlaceholder')"
        :tooltip="false"
        :tight="false"
        class="text-muted-foreground"
        @click="appStore.toggleCommandMenu()"
      >
        <Search aria-hidden="true" />
      </ActionIconButton>
    </TooltipTrigger>
    <TooltipContent side="bottom">
      {{ t('common.searchPlaceholder') }}
    </TooltipContent>
  </Tooltip>
  <!-- 桌面端：描边搜索框样式，右侧提示 ⌘K -->
  <Button
    v-else
    :data-tour="TOUR_ANCHOR.MENU_SEARCH"
    variant="outline"
    size="sm"
    class="h-control justify-between gap-tight px-tight text-xs text-muted-foreground hover:text-muted-foreground"
    @click="appStore.toggleCommandMenu()"
  >
    <span class="row gap-tight">
      <Search class="size-3.5 shrink-0" aria-hidden="true" />
      <span>{{ t('common.searchPlaceholder') }}</span>
    </span>
    <kbd class="keycap-muted">
      ⌘K
    </kbd>
  </Button>
</template>
