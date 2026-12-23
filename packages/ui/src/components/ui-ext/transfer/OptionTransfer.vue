<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { TransferOption, TransferOptionValue } from './types'
import { ArrowRightLeft } from '@lucide/vue'
import { Button } from '@panova/ui/components/ui/button'
import { cn } from '@panova/ui/lib/cn'
import { BADGE_BASE_CLASS } from '@panova/ui/lib/tone'
import { createReusableTemplate } from '@vueuse/core'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import TransferColumn from './TransferColumn.vue'
import { matchTransferOption, useTransferModel } from './useTransferModel'

// 左右穿梭选择器：左边候选、右边已选，支持搜索、批量添加和移除
defineOptions({ name: 'OptionTransfer' })

const props = withDefaults(defineProps<{
  /** 已选值集合；空数组等价于全部未选 */
  modelValue?: TransferOptionValue[]
  /** 全量候选项 */
  options?: TransferOption[]
  /** 左栏标题 */
  sourceTitle?: string
  /** 右栏标题 */
  targetTitle?: string
  /** 搜索框占位符，默认 `common.search` */
  searchPlaceholder?: string
  /** 左右两栏的最小高度样式 */
  columnMinHeight?: string
  /** 在纵向排列的父容器中占满剩余高度，左右两栏随容器拉伸并在栏内滚动 */
  fill?: boolean
  /** 整个选择区域的额外样式类 */
  class?: HTMLAttributes['class']
}>(), {
  modelValue: () => [],
  options: () => [],
  sourceTitle: '',
  targetTitle: '',
  fill: false,
})

const emit = defineEmits<{
  /** 左右列表操作后的所有已选业务值 */
  'update:modelValue': [value: TransferOptionValue[]]
}>()

/** 两栏共用的选项主体：主文案、次级文案和说明 */
const [DefineOptionBody, OptionBody] = createReusableTemplate<{ option: TransferOption }>()

/** 列表版与树形版共用选中集合和回写方法 */
const { selectedSet, emitModel, setSelected } = useTransferModel(props, emit)

const { t } = useI18n()

/** 候选栏只按左侧关键词过滤 */
const leftKeyword = ref('')

/** 已选栏只按右侧关键词过滤 */
const rightKeyword = ref('')

// 候选项变化后重置搜索关键字
watch(() => props.options, () => {
  leftKeyword.value = ''
  rightKeyword.value = ''
})

/** 左栏显示尚未选择且符合搜索条件的选项 */
const availableOptions = computed(() =>
  props.options.filter(opt => !selectedSet.value.has(opt.value) && matchTransferOption(opt, leftKeyword.value)),
)

/** 右栏显示已经选择且符合搜索条件的选项 */
const assignedOptions = computed(() =>
  props.options.filter(opt => selectedSet.value.has(opt.value) && matchTransferOption(opt, rightKeyword.value)),
)

/** 候选栏计数只算还能加入的选项，禁用项不计 */
const availableCount = computed(() => availableOptions.value.filter(opt => !opt.disabled).length)

/** 批量加入当前可见且未禁用的候选项 */
function handleAddAllVisible() {
  const next = new Set(selectedSet.value)

  availableOptions.value.forEach((opt) => {
    if (!opt.disabled) {
      next.add(opt.value)
    }
  })
  emitModel(next)
}

/** 批量移除当前可见且未禁用的已选项 */
function handleRemoveAllVisible() {
  const next = new Set(selectedSet.value)

  assignedOptions.value.forEach((opt) => {
    if (!opt.disabled) {
      next.delete(opt.value)
    }
  })
  emitModel(next)
}

/** 左右两栏的高度样式：铺满容器时取消默认最小高度，避免撑破父容器 */
const columnHeightClass = computed(() => props.columnMinHeight ?? (props.fill ? 'min-h-0' : 'min-h-120'))
</script>

<template>
  <div
    :class="cn(
      'grid grid-cols-1 gap-tight sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]',
      props.fill && 'min-h-0 flex-1 grid-rows-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:grid-rows-1',
      props.class,
    )"
  >
    <DefineOptionBody v-slot="{ option }">
      <div class="min-w-0 flex-1">
        <div class="truncate font-medium">
          {{ option.label }}
          <span v-if="option.subLabel" class="ml-1 font-mono text-caption-muted">{{ option.subLabel }}</span>
        </div>
        <div v-if="option.description" class="truncate text-caption-muted">
          {{ option.description }}
        </div>
      </div>
    </DefineOptionBody>

    <!-- 左栏：候选项，顶部搜索加"全部加入" -->
    <TransferColumn
      v-model:keyword="leftKeyword"
      :class="columnHeightClass"
      :title="props.sourceTitle"
      :count="availableCount"
      :empty="availableOptions.length === 0"
      :search-placeholder="props.searchPlaceholder"
    >
      <template #actions>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          class="transfer-toolbar-action"
          :disabled="availableOptions.length === 0"
          @click="handleAddAllVisible"
        >
          {{ t('transfer.addAll') }}
        </Button>
      </template>
      <div
        v-for="option in availableOptions"
        :key="String(option.value)"
        class="choice-row"
        :class="option.disabled && 'pointer-events-none opacity-60'"
        @click="!option.disabled && setSelected(option.value, true)"
      >
        <Button
          type="button"
          variant="ghost"
          class="h-auto min-w-0 flex-1 justify-start px-0 py-1 text-left font-normal whitespace-normal hover:bg-transparent"
          :disabled="option.disabled"
          :aria-label="t('transfer.addOne', { label: option.label })"
          @click.stop="setSelected(option.value, true)"
        >
          <OptionBody :option="option" />
        </Button>
      </div>
    </TransferColumn>

    <!-- 中间：方向图标和已选/总数计数 -->
    <aside class="row-center gap-tight text-muted-foreground sm:col sm:min-w-12 sm:pt-14">
      <ArrowRightLeft class="size-5" />
      <div :class="cn(BADGE_BASE_CLASS, 'bg-muted')">
        {{ selectedSet.size }} / {{ props.options.length }}
      </div>
    </aside>

    <!-- 右栏：已选项，顶部搜索加"全部移除" -->
    <TransferColumn
      v-model:keyword="rightKeyword"
      :class="columnHeightClass"
      :title="props.targetTitle"
      :count="assignedOptions.length"
      :empty="assignedOptions.length === 0"
      :search-placeholder="props.searchPlaceholder"
    >
      <template #actions>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          class="transfer-toolbar-action danger-action-state"
          :disabled="assignedOptions.length === 0"
          @click="handleRemoveAllVisible"
        >
          {{ t('transfer.removeAll') }}
        </Button>
      </template>
      <div
        v-for="option in assignedOptions"
        :key="String(option.value)"
        class="choice-row"
        :class="option.disabled && 'pointer-events-none opacity-60'"
        @click="!option.disabled && setSelected(option.value, false)"
      >
        <Button
          type="button"
          variant="ghost"
          class="h-auto min-w-0 flex-1 justify-start px-0 py-1 text-left font-normal whitespace-normal hover:bg-transparent"
          :disabled="option.disabled"
          :aria-label="t('transfer.removeOne', { label: option.label })"
          @click.stop="setSelected(option.value, false)"
        >
          <OptionBody :option="option" />
        </Button>
      </div>
    </TransferColumn>
  </div>
</template>
