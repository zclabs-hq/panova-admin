<script setup lang="ts">
import type { FilterViewType } from '@panova/framework/service/api'
import { ConfirmDialog } from '@panova/framework/components/form'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, FILTER_VIEW_TYPE } from '@panova/framework/enums'
import { Tabs, TabsList, TabsTrigger } from '@panova/ui/components/ui/tabs'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { isEnumValue } from '@panova/utils/value'
import { shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { injectTableFilterContext } from '../composables/useTableFilterContext'

// 基础 / 高级切换；有已填条件时先确认，两种快照结构不同，不能直接带过去
defineOptions({ name: 'FilterModeSwitch' })

const { t } = useI18n()

/** 筛选视图类型字典 */
const viewTypeDict = useDict(DICT_TYPE.FILTER_VIEW_TYPE)

/** 当前表格的筛选模式及已填条件 */
const ctx = injectTableFilterContext()

/** 确认框里暂存的目标模式，确认后才真正切换 */
const pendingMode = shallowRef<FilterViewType>()

/** 已填条件切换时的确认框状态 */
const { state: switchConfirmOpen, setTrue: showSwitchConfirm, setValue: setSwitchConfirmOpen } = useBoolean()

/**
 * 点到另一个模式时，有已填条件先弹确认，空条件直接切
 *
 * @param next 目标模式
 */
function requestSwitchMode(next: FilterViewType) {
  if (next === ctx.mode.value) {
    return
  }
  if (ctx.hasFilledConditions.value) {
    pendingMode.value = next
    showSwitchConfirm()
    return
  }
  ctx.switchMode(next)
}

/**
 * Tabs 回写的是字符串，收窄成筛选模式后再切
 * @param value Tabs 控件返回的目标模式值
 */
function handleModeChange(value: string | number) {
  if (isEnumValue(FILTER_VIEW_TYPE, value)) {
    requestSwitchMode(value)
  }
}

/** 确认后切到暂存的目标模式，并关掉确认框 */
function confirmSwitchMode() {
  if (pendingMode.value != null) {
    ctx.switchMode(pendingMode.value)
  }
  pendingMode.value = undefined
  setSwitchConfirmOpen(false)
}
</script>

<template>
  <div class="contents">
    <Tabs
      :model-value="ctx.mode.value"
      class="max-w-full min-w-0"
      @update:model-value="handleModeChange"
    >
      <TabsList class="tabs-list-compact max-w-full">
        <TabsTrigger :value="FILTER_VIEW_TYPE.BASIC" class="tabs-trigger-compact">
          {{ viewTypeDict.label(FILTER_VIEW_TYPE.BASIC) }}
        </TabsTrigger>
        <TabsTrigger :value="FILTER_VIEW_TYPE.ADVANCED" class="tabs-trigger-compact">
          {{ viewTypeDict.label(FILTER_VIEW_TYPE.ADVANCED) }}
        </TabsTrigger>
      </TabsList>
    </Tabs>

    <ConfirmDialog
      :open="switchConfirmOpen"
      :title="t('advancedFilter.switchModeConfirmTitle')"
      :message="t('advancedFilter.switchModeConfirmMessage')"
      :ok-text="t('common.confirm')"
      @update:open="setSwitchConfirmOpen"
      @confirm="confirmSwitchMode"
      @cancel="setSwitchConfirmOpen(false)"
    />
  </div>
</template>
