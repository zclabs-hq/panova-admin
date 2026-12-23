<script setup lang="ts" generic="T extends string | number">
import type { SelectOption } from '../select'
import { Button } from '@panova/ui/components/ui/button'

// 胶囊分段单选：一行互斥按钮组，外观偏好与设置面板等场景共用
defineOptions({ name: 'SegmentedButtonGroup' })

const props = defineProps<{
  /** 可选项列表，可带前置图标 */
  options: readonly Pick<SelectOption<T>, 'value' | 'label' | 'icon'>[]
  /** 当前选中值 */
  modelValue: T
  /** 是否禁用整组 */
  disabled?: boolean
  /** 选项均分并撑满容器宽度 */
  fill?: boolean
}>()

const emit = defineEmits<{
  /** 新选中的选项值 */
  'update:modelValue': [value: T]
}>()
</script>

<template>
  <div class="row tabs-list-compact shrink-0 rounded-lg bg-muted" :class="props.fill && 'w-full'">
    <Button
      v-for="option in props.options"
      :key="option.value"
      variant="ghost"
      size="sm"
      :disabled="props.disabled"
      :aria-pressed="props.modelValue === option.value"
      class="tabs-trigger-compact hover:bg-transparent"
      :class="[
        props.fill && 'flex-1',
        props.modelValue === option.value
          ? 'pointer-events-none bg-background text-foreground dark:bg-input/30'
          : 'text-muted-foreground hover:text-foreground',
      ]"
      @click="emit('update:modelValue', option.value)"
    >
      <component :is="option.icon" v-if="option.icon" aria-hidden="true" class="size-3.5" />
      {{ option.label }}
    </Button>
  </div>
</template>
