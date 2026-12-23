<script setup lang="ts">
import { ChevronLeft } from '@lucide/vue'
import { Button } from '@panova/ui/components/ui/button'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@panova/ui/components/ui/resizable'
import { useViewport } from '@panova/utils/composables/useViewport'
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

// 主从分栏外壳：桌面端使用左右可拖拽分栏，移动端切换为单栏
defineOptions({ name: 'MasterDetailLayout' })

const props = withDefaults(defineProps<{
  /** 桌面端左栏初始占比，右栏自动取 100 减去该值 */
  masterDefaultSize?: number
  /** 桌面端左栏最小占比 */
  masterMinSize?: number
  /** 桌面端左栏最大占比，不传则不限制 */
  masterMaxSize?: number
  /** 桌面端右栏最小占比 */
  detailMinSize?: number
}>(), {
  masterDefaultSize: 20,
  masterMinSize: 16,
  masterMaxSize: undefined,
  detailMinSize: 55,
})

/** 左栏放列表，右栏放详情 */
defineSlots<{
  /** 列表栏，选中记录后调用 showRecord 在移动端切到详情 */
  master?: (props: { showRecord: () => void }) => unknown
  /** 详情栏 */
  detail?: () => unknown
}>()

const { t } = useI18n()

/** 屏幕宽度决定双栏与单栏布局 */
const { isMobile } = useViewport()

/** 移动端当前展示的栏；桌面端左右同时可见，该状态被忽略 */
const view = ref<'master' | 'detail'>('master')

/** 移动端从列表进入详情；桌面端两栏同时显示，调用不改变布局 */
function showRecord() {
  view.value = 'detail'
}

/** 移动端从详情返回列表 */
function showList() {
  view.value = 'master'
}

// 从桌面切回移动端时回到列表，避免停留在无上下文的详情栏
watch(isMobile, (mobile) => {
  if (mobile)
    view.value = 'master'
})
</script>

<template>
  <!-- 桌面端：左右可拖拽分栏，比例和最小、最大宽度由各页面传入 -->
  <!-- 分栏外壳保留外扩焦点环，具体内容区负责滚动和裁剪 -->
  <ResizablePanelGroup
    v-if="!isMobile"
    direction="horizontal"
    class="min-h-0 min-w-0 flex-1 gap-tight overflow-visible! sm:gap-base"
  >
    <ResizablePanel
      :default-size="props.masterDefaultSize"
      :min-size="props.masterMinSize"
      :max-size="props.masterMaxSize"
      class="col min-h-0 min-w-0"
    >
      <slot name="master" :show-record="showRecord" />
    </ResizablePanel>

    <ResizableHandle with-handle />

    <ResizablePanel
      :default-size="100 - props.masterDefaultSize"
      :min-size="props.detailMinSize"
      class="col min-h-0 min-w-0 overflow-visible!"
    >
      <slot name="detail" />
    </ResizablePanel>
  </ResizablePanelGroup>

  <!-- 移动端：一次只显示一栏，列表与详情均保持挂载以留存选中态与滚动位置 -->
  <div v-else class="col min-h-0 min-w-0 flex-1">
    <div v-show="view === 'master'" class="col min-h-0 min-w-0 flex-1">
      <slot name="master" :show-record="showRecord" />
    </div>

    <div v-show="view === 'detail'" class="col min-h-0 min-w-0 flex-1 gap-tight">
      <!-- 返回栏：仅移动端出现，回到左侧列表 -->
      <Button
        variant="ghost"
        size="sm"
        class="w-fit shrink-0 gap-tight"
        @click="showList"
      >
        <ChevronLeft class="size-4" aria-hidden="true" />
        <span>{{ t('common.backToList') }}</span>
      </Button>

      <div class="col min-h-0 min-w-0 flex-1">
        <slot name="detail" />
      </div>
    </div>
  </div>
</template>
