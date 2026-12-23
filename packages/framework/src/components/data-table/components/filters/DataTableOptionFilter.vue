<script setup lang="ts">
import type { DataTableFilterOption, DataTableFilterValue } from '../../types'
import { Check } from '@lucide/vue'
import { Button } from '@panova/ui/components/ui/button'
import { cn } from '@panova/ui/lib/cn'

// 数据表格选项筛选器
defineOptions({ name: 'DataTableOptionFilter' })

const props = withDefaults(defineProps<Props>(), {
  options: () => [],
})

const emit = defineEmits<{
  /** 点击选项后回传要切换的值 */
  toggle: [value: DataTableFilterValue]
}>()

interface Props {
  /** 可选项数组 */
  options?: DataTableFilterOption[]
  /** 当前已选值集合 */
  selectedValues: ReadonlySet<DataTableFilterValue>
}
</script>

<template>
  <!-- 选项筛选：显示可勾选的选项列表，点击切换选中状态 -->
  <div class="option-list max-h-64 overflow-auto">
    <Button
      v-for="option in props.options"
      :key="String(option.value)"
      type="button"
      variant="ghost"
      size="sm"
      :aria-pressed="props.selectedValues.has(option.value)"
      :class="cn(
        'select-option-row h-auto min-h-control-tight w-full justify-start px-tight font-normal has-[>svg]:px-tight',
        props.selectedValues.has(option.value) && 'option-row-selected',
      )"
      @click="emit('toggle', option.value)"
    >
      <span
        :class="cn(
          'row-center size-4 shrink-0 rounded-sm border',
          props.selectedValues.has(option.value) ? 'border-primary bg-primary text-primary-foreground' : 'border-input text-transparent',
        )"
      >
        <Check class="size-3" aria-hidden="true" />
      </span>
      <span class="truncate">{{ option.label }}</span>
    </Button>
  </div>
</template>
