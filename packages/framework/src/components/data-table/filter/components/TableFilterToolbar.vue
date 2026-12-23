<script setup lang="ts">
import type { TableFilterContext } from '../types'
import { SlidersHorizontal } from '@lucide/vue'
import { useDict } from '@panova/framework/composables/useDict'
import { TOUR_ANCHOR } from '@panova/framework/constants/tour'
import { DICT_TYPE, FILTER_VIEW_TYPE } from '@panova/framework/enums'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { Popover, PopoverContent, PopoverTrigger } from '@panova/ui/components/ui/popover'
import { useViewport } from '@panova/utils/composables/useViewport'
import { createReusableTemplate } from '@vueuse/core'
import { provideTableFilterContext } from '../composables/useTableFilterContext'
import FilterModeSwitch from './FilterModeSwitch.vue'
import FilterViewMenu from './FilterViewMenu.vue'
import TableFilterSettingsSheet from './TableFilterSettingsSheet.vue'

// 视图、模式切换和字段配置；只开了 basic 时不渲染模式切换
defineOptions({ name: 'TableFilterToolbar' })

const props = defineProps<{
  /** 当前表格的筛选状态 */
  ctx: TableFilterContext
}>()

/** 筛选视图类型字典 */
const viewTypeDict = useDict(DICT_TYPE.FILTER_VIEW_TYPE)

// 视图菜单、模式切换和设置抽屉从这里读取上下文
provideTableFilterContext(props.ctx)

/** 移动端将操作折叠到弹出层 */
const { isMobile } = useViewport()

/** 折叠与展开共用的筛选工具项 */
const [DefineFilterTools, ReuseFilterTools] = createReusableTemplate()
</script>

<template>
  <DefineFilterTools>
    <FilterViewMenu />
    <div v-if="props.ctx.allowsAdvanced" :class="isMobile ? 'order-last col-span-2' : 'contents'">
      <FilterModeSwitch />
    </div>
    <TableFilterSettingsSheet />
  </DefineFilterTools>

  <Popover v-if="isMobile">
    <PopoverTrigger as-child>
      <ActionIconButton
        :data-tour="TOUR_ANCHOR.TABLE_FILTER_TOOLS"
        :label="viewTypeDict.label(props.ctx.mode.value)"
        :tight="false"
        variant="outline"
        :aria-pressed="props.ctx.mode.value === FILTER_VIEW_TYPE.ADVANCED"
        :class="props.ctx.mode.value === FILTER_VIEW_TYPE.ADVANCED && 'bg-selection text-selection-foreground hover:bg-selection hover:text-selection-foreground dark:bg-selection dark:hover:bg-selection'"
      >
        <SlidersHorizontal class="size-4" aria-hidden="true" />
      </ActionIconButton>
    </PopoverTrigger>
    <PopoverContent align="end" class="grid w-auto grid-cols-[1fr_auto] gap-tight p-tight">
      <ReuseFilterTools />
    </PopoverContent>
  </Popover>
  <div v-else :data-tour="TOUR_ANCHOR.TABLE_FILTER_TOOLS" class="row gap-tight">
    <ReuseFilterTools />
  </div>
</template>
