<script setup lang="ts" generic="TOption extends SelectOption<string | number>">
import type { HTMLAttributes } from 'vue'
import type { SelectOption } from '../select'
import { ChevronsUpDown } from '@lucide/vue'
import { Button } from '@panova/ui/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@panova/ui/components/ui/tabs'
import { cn } from '@panova/ui/lib/cn'
import { useViewport } from '@panova/utils/composables/useViewport'
import { computed } from 'vue'
import { OptionSelect } from '../select'

// 分段选项在移动端收成下拉，两种布局共用选中值和附加内容
defineOptions({ name: 'ResponsiveTabs', inheritAttrs: false })

const props = defineProps<{
  /** 当前选中值，由调用方维护 */
  modelValue: TOption['value']
  /** 分段与下拉共用的选项 */
  options: TOption[]
  /** 控件的读屏名称，也用于没有匹配项时的选择提示 */
  label: string
  /** 禁用整个切换控件 */
  disabled?: boolean
  /** 两种布局共用的外层样式 */
  class?: HTMLAttributes['class']
  /** 移动端下拉的宽度等样式 */
  dropdownClass?: HTMLAttributes['class']
}>()

const emit = defineEmits<{
  /** 只回写可用选项的原始值 */
  'update:modelValue': [value: TOption['value']]
}>()

/** 页签、当前下拉值和下拉选项共用附加内容 */
defineSlots<{
  /** 标签后的计数等内容 */
  suffix?: (props: { option: TOption }) => unknown
}>()

/** 沿用全局移动端断点 */
const { isMobile } = useViewport()

/** 当前选项用于在下拉触发器中保留计数等内容 */
const selectedOption = computed(() => props.options.find(option => option.value === props.modelValue))

/**
 * 桌面分段和移动端下拉共用同一条更新路径
 * @param value 控件回写的选项值
 */
function handleChange(value: unknown) {
  // 忽略清空、禁用项和重复选择
  const option = props.options.find(candidate => candidate.value === value)

  if (option && !props.disabled && !option.disabled && option.value !== props.modelValue) {
    emit('update:modelValue', option.value)
  }
}
</script>

<template>
  <OptionSelect
    v-if="isMobile"
    v-bind="$attrs"
    :model-value="props.modelValue"
    :options="props.options"
    :aria-label="props.label"
    :placeholder="props.label"
    :disabled="props.disabled"
    search-mode="none"
    :class="cn('w-32 max-w-full shrink-0', props.dropdownClass, props.class)"
    @update:model-value="handleChange"
  >
    <template v-if="$slots.suffix" #trigger="{ open, label: selectedLabel, placeholder }">
      <Button
        type="button"
        variant="outline"
        size="sm"
        role="combobox"
        :aria-expanded="open"
        :disabled="props.disabled"
        class="w-full min-w-0 justify-between px-tight font-normal"
      >
        <span class="row min-w-0 gap-tight">
          <span class="truncate">{{ selectedLabel || placeholder }}</span>
          <slot v-if="selectedOption" name="suffix" :option="selectedOption" />
        </span>
        <ChevronsUpDown class="size-4 shrink-0 opacity-50" aria-hidden="true" />
      </Button>
    </template>
    <template #option="{ option }">
      <span class="min-w-0 flex-1 truncate">{{ option.label }}</span>
      <slot name="suffix" :option="option" />
    </template>
  </OptionSelect>
  <Tabs
    v-else
    v-bind="$attrs"
    :model-value="props.modelValue"
    :class="cn('max-w-full shrink-0', props.class)"
    @update:model-value="handleChange"
  >
    <TabsList class="tabs-list-compact" :aria-label="props.label">
      <TabsTrigger
        v-for="option in props.options"
        :key="option.value"
        :value="option.value"
        :disabled="props.disabled || option.disabled"
        class="tabs-trigger-compact"
      >
        {{ option.label }}
        <slot name="suffix" :option="option" />
      </TabsTrigger>
    </TabsList>
  </Tabs>
</template>
