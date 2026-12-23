<script setup lang="ts">
import type { DashboardLayoutEntry } from '../shared'
import { ArrowDown, ArrowUp, GripVertical, RotateCcw } from '@lucide/vue'
import { FormSheet } from '@panova/framework/components/form'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { VueDraggable } from '@panova/ui/components/ui-ext/draggable'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { Switch } from '@panova/ui/components/ui/switch'
import { cn } from '@panova/ui/lib/cn'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { usePreferredReducedMotion } from '@vueuse/core'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import DashboardSpanStepper from './DashboardSpanStepper.vue'

// 自定义工作台配置抽屉：快速切换卡片显隐、按档调整宽度并保存或恢复默认
defineOptions({ name: 'DashboardCustomizeSheet' })

const props = defineProps<Props>()

const emit = defineEmits<{
  /** 切换抽屉打开状态 */
  'update:open': [value: boolean]
  /** 切换指定卡片的显隐 */
  'toggleVisible': [widgetKey: string, visible: boolean]
  /** 放大或缩小指定卡片的 12 栏宽度档位 */
  'stepSpan': [widgetKey: string, direction: 'shrink' | 'expand']
  /** 把指定卡片前移或后移一位 */
  'move': [widgetKey: string, offset: -1 | 1]
  /** 拖动后的完整卡片顺序，包含隐藏卡片 */
  'reorder': [entries: DashboardLayoutEntry[]]
  /** 提交保存当前工作台布局 */
  'save': []
  /** 恢复当前工作区默认布局 */
  'reset': []
}>()

interface Props {
  /** 抽屉打开状态 */
  open: boolean
  /** 当前编辑态的全部可用卡片列表 */
  entries: DashboardLayoutEntry[]
  /** 是否正在保存布局 */
  saving: boolean
  /** 是否正在恢复默认 */
  resetting: boolean
}

const { t } = useI18n()

/** 用户开启减少动态效果时关闭排序动画 */
const reducedMotion = usePreferredReducedMotion()

/** 保存或恢复默认期间禁止调整抽屉项 */
const busy = computed(() => props.saving || props.resetting)
</script>

<template>
  <FormSheet
    :open="props.open"
    width="sm"
    :title="t('page.dashboard.workbench.customizeTitle')"
    :description="t('page.dashboard.workbench.customizeDesc')"
    :loading="props.saving"
    :ok-text="t('page.dashboard.workbench.saveLayout')"
    @update:open="value => emit('update:open', value)"
    @submit="emit('save')"
  >
    <VueDraggable
      :model-value="props.entries"
      handle="[data-widget-drag]"
      :animation="reducedMotion === 'reduce' ? 0 : 150"
      :disabled="busy"
      class="col gap-tight"
      @update:model-value="(entries: DashboardLayoutEntry[]) => emit('reorder', entries)"
    >
      <div
        v-for="(entry, index) in props.entries"
        :key="entry.widgetKey"
        class="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-tight rounded-lg surface-raised p-tight md:grid-cols-[auto_minmax(0,1fr)_auto]"
      >
        <span
          data-widget-drag
          class="row-center size-control cursor-grab touch-none text-muted-foreground active:cursor-grabbing"
          :title="t('page.dashboard.workbench.dragHandle')"
          aria-hidden="true"
        >
          <GripVertical class="size-4" />
        </span>
        <div class="col min-w-0 gap-0.5">
          <div class="row gap-tight">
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
          <p v-if="entry.definition.descriptionKey" class="truncate text-caption-muted">
            {{ t(entry.definition.descriptionKey) }}
          </p>
        </div>

        <div class="col-start-2 row flex-wrap justify-end gap-tight md:col-start-auto">
          <div class="row gap-1">
            <ActionIconButton
              :label="t('page.dashboard.workbench.moveUp')"
              :disabled="busy || index === 0"
              @click="emit('move', entry.widgetKey, -1)"
            >
              <ArrowUp class="size-3.5" aria-hidden="true" />
            </ActionIconButton>
            <ActionIconButton
              :label="t('page.dashboard.workbench.moveDown')"
              :disabled="busy || index === props.entries.length - 1"
              @click="emit('move', entry.widgetKey, 1)"
            >
              <ArrowDown class="size-3.5" aria-hidden="true" />
            </ActionIconButton>
          </div>
          <DashboardSpanStepper
            class="rounded-md surface-muted px-1.5 py-0.5"
            :span="entry.span"
            :definition="entry.definition"
            :disabled="busy || !entry.visible"
            @step="direction => emit('stepSpan', entry.widgetKey, direction)"
          />
          <Switch
            :model-value="entry.visible"
            :disabled="busy"
            :aria-label="t(entry.definition.titleKey)"
            @update:model-value="value => emit('toggleVisible', entry.widgetKey, value)"
          />
        </div>
      </div>
    </VueDraggable>

    <template #footer-before>
      <LoadingButton
        variant="ghost"
        size="sm"
        :loading="props.resetting"
        :disabled="props.saving"
        @click="emit('reset')"
      >
        <template #icon>
          <RotateCcw class="size-3.5" aria-hidden="true" />
        </template>
        {{ t('page.dashboard.workbench.restoreDefault') }}
      </LoadingButton>
    </template>
  </FormSheet>
</template>
