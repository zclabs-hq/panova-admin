<script setup lang="ts">
import type { DashboardLayoutEntry } from '../shared'
import {
  Check,
  EyeOff,
  GripVertical,
  RotateCcw,
  SlidersHorizontal,
} from '@lucide/vue'
import { ErrorBoundary, LoadingState } from '@panova/framework/components/feedback'
import { ConfirmDialog } from '@panova/framework/components/form'
import { PageMain } from '@panova/framework/components/page'
import { useTourHost } from '@panova/framework/components/tour'
import { TOUR_ANCHOR } from '@panova/framework/constants/tour'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { VueDraggable } from '@panova/ui/components/ui-ext/draggable'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { PlainButton } from '@panova/ui/components/ui-ext/plain-button'
import { Button } from '@panova/ui/components/ui/button'
import { cn } from '@panova/ui/lib/cn'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { usePreferredReducedMotion } from '@vueuse/core'
import { computed, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { useDashboardWorkbench } from '../composables/useDashboardWorkbench'
import { DASHBOARD_SPAN_CLASSES } from '../shared'
import DashboardCustomizeSheet from './DashboardCustomizeSheet.vue'
import DashboardSpanStepper from './DashboardSpanStepper.vue'

// 平台后台与租户工作区共用的工作台容器
defineOptions({ name: 'DashboardWorkbench' })

const props = defineProps<Props>()

interface Props {
  /** 当前工作区标识 */
  workspace: 'platform' | 'workspace'
}

const { t } = useI18n()

/** 用户开启减少动态效果时关闭拖拽排序动画 */
const reducedMotion = usePreferredReducedMotion()

/** 工作台卡片布局以及编辑、保存状态 */
const workbench = useDashboardWorkbench({
  workspace: props.workspace,
})

/** 编辑态下供拖拽容器双向绑定的可见卡片列表 */
const draggableEntries = computed<DashboardLayoutEntry[]>({
  get: () => workbench.visibleEntries.value,
  set: next => workbench.handleReorderEntries(next),
})

/** 保存或恢复默认期间禁止调整布局 */
const busy = computed(() => workbench.saving.value || workbench.resetting.value)

// 首页布局导览先进入编辑态，等卡片换成可拖动的样子再开始
useTourHost('dashboard-layout', async () => {
  if (!(await workbench.handleEnterEdit()))
    return false

  await nextTick()
  return true
})
</script>

<template>
  <PageMain :fixed="false" class="@container/workbench col gap-base">
    <h1 class="sr-only">
      {{ t('route.dashboard') }}
    </h1>
    <div v-if="workbench.editing.value" :data-tour="TOUR_ANCHOR.DASHBOARD_TOOLBAR" class="@container row flex-wrap justify-end gap-tight">
      <p class="mr-auto hidden text-description-muted @2xl:block">
        {{ t('page.dashboard.workbench.editHint') }}
      </p>
      <Button
        :data-tour="TOUR_ANCHOR.DASHBOARD_LIBRARY"
        variant="outline"
        size="sm"
        :disabled="busy"
        @click="workbench.handleOpenCustomizeSheet"
      >
        <SlidersHorizontal class="size-3.5" aria-hidden="true" />
        {{ t('page.dashboard.workbench.widgetDrawer') }}
      </Button>
      <LoadingButton
        variant="ghost"
        size="sm"
        :loading="workbench.resetting.value"
        :disabled="workbench.saving.value"
        @click="workbench.handleOpenResetDialog"
      >
        <template #icon>
          <RotateCcw class="size-3.5" aria-hidden="true" />
        </template>
        {{ t('page.dashboard.workbench.restoreDefault') }}
      </LoadingButton>
      <Button
        variant="ghost"
        size="sm"
        :disabled="busy"
        @click="workbench.handleCancelEdit"
      >
        {{ t('common.cancel') }}
      </Button>
      <LoadingButton
        size="sm"
        :loading="workbench.saving.value"
        :disabled="workbench.resetting.value"
        @click="workbench.handleSaveLayout"
      >
        <template #icon>
          <Check class="size-3.5" aria-hidden="true" />
        </template>
        {{ t('page.dashboard.workbench.saveLayout') }}
      </LoadingButton>
    </div>

    <!-- 布局首次加载态 -->
    <LoadingState v-if="workbench.loadingLayout.value" />

    <!-- 所有卡片均被隐藏时的空态引导 -->
    <div
      v-else-if="workbench.visibleEntries.value.length === 0"
      class="col items-center justify-center gap-base rounded-lg surface-dashed py-shell text-center"
    >
      <div class="col gap-1">
        <p class="text-title-compact">
          {{ t('page.dashboard.workbench.emptyTitle') }}
        </p>
        <p class="text-description-muted">
          {{ t('page.dashboard.workbench.emptyDesc') }}
        </p>
      </div>
      <div class="row gap-tight">
        <Button
          size="sm"
          :disabled="busy"
          @click="workbench.handleOpenCustomizeSheet"
        >
          <SlidersHorizontal class="size-3.5" aria-hidden="true" />
          {{ t('page.dashboard.workbench.widgetDrawer') }}
        </Button>
        <LoadingButton
          variant="outline"
          size="sm"
          :loading="workbench.resetting.value"
          :disabled="workbench.saving.value"
          @click="workbench.handleOpenResetDialog"
        >
          <template #icon>
            <RotateCcw class="size-3.5" aria-hidden="true" />
          </template>
          {{ t('page.dashboard.workbench.restoreDefault') }}
        </LoadingButton>
      </div>
    </div>

    <!-- 编辑态：12 栏拖拽重排 + 按档调整宽度 -->
    <VueDraggable
      v-else-if="workbench.editing.value"
      v-model="draggableEntries"
      class="grid grid-cols-12 gap-base"
      handle=".dashboard-widget-drag-handle"
      :animation="reducedMotion === 'reduce' ? 0 : 180"
      :disabled="busy"
    >
      <div
        v-for="entry in draggableEntries"
        :key="entry.widgetKey"
        :class="cn('col min-w-0 overflow-hidden rounded-xl border border-dashed border-primary/50 bg-card', DASHBOARD_SPAN_CLASSES[entry.span])"
      >
        <div class="row-between gap-tight border-b bg-muted/40 px-base py-tight">
          <div class="row min-w-0 gap-tight">
            <PlainButton
              :data-tour="TOUR_ANCHOR.DASHBOARD_DRAG"
              class="dashboard-widget-drag-handle cursor-grab rounded p-0.5 text-muted-foreground focus-ring hover:bg-accent hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
              :disabled="busy"
              :aria-label="t('page.dashboard.workbench.dragHandle')"
            >
              <GripVertical class="size-4" aria-hidden="true" />
            </PlainButton>
            <span class="truncate text-title-compact">
              {{ t(entry.definition.titleKey) }}
            </span>
            <span
              v-if="entry.definition.isSample"
              :class="cn(BADGE_BASE_CLASS, 'shrink-0', TONE_CLASS.muted)"
            >
              {{ t('page.dashboard.workbench.sampleBadge') }}
            </span>
          </div>

          <div :data-tour="TOUR_ANCHOR.DASHBOARD_CARD_ACTIONS" class="row shrink-0 gap-1">
            <DashboardSpanStepper
              :span="entry.span"
              :definition="entry.definition"
              :disabled="busy"
              @step="direction => workbench.handleStepSpan(entry.widgetKey, direction)"
            />
            <ActionIconButton
              :label="t('page.dashboard.workbench.hideWidget')"
              :disabled="busy"
              @click="workbench.handleToggleVisible(entry.widgetKey, false)"
            >
              <EyeOff class="size-3.5" aria-hidden="true" />
            </ActionIconButton>
          </div>
        </div>

        <div class="pointer-events-none min-w-0 flex-1 select-none" :inert="true">
          <ErrorBoundary>
            <component :is="entry.definition.widget" :span="entry.span" :editing="true" />
          </ErrorBoundary>
        </div>
      </div>
    </VueDraggable>

    <!-- 浏览态：按用户 12 栏有效布局渲染卡片，单卡独立错误边界隔离 -->
    <div v-else class="grid grid-cols-12 gap-base">
      <div
        v-for="entry in workbench.visibleEntries.value"
        :key="entry.widgetKey"
        :class="cn('min-w-0', DASHBOARD_SPAN_CLASSES[entry.span])"
      >
        <ErrorBoundary>
          <component :is="entry.definition.widget" :span="entry.span" :editing="false" />
        </ErrorBoundary>
      </div>
    </div>

    <DashboardCustomizeSheet
      :open="workbench.customizeSheetOpen.value"
      :entries="workbench.activeEntries.value"
      :saving="workbench.saving.value"
      :resetting="workbench.resetting.value"
      @update:open="value => value ? workbench.handleOpenCustomizeSheet() : workbench.handleCloseCustomizeSheet()"
      @toggle-visible="workbench.handleToggleVisible"
      @step-span="workbench.handleStepSpan"
      @move="workbench.handleMoveEntry"
      @reorder="workbench.handleReorderEntries"
      @save="workbench.handleSaveLayout"
      @reset="workbench.handleOpenResetDialog"
    />

    <!-- 恢复默认会清空当前工作区的自定义布局，先二次确认 -->
    <ConfirmDialog
      :open="workbench.resetDialogOpen.value"
      :title="t('page.dashboard.workbench.resetConfirmTitle')"
      :message="t('page.dashboard.workbench.resetConfirmMessage')"
      :ok-text="t('page.dashboard.workbench.restoreDefault')"
      :loading="workbench.resetting.value"
      @update:open="workbench.handleResetConfirmOpenChange"
      @confirm="workbench.handleResetLayout"
    />
  </PageMain>
</template>
