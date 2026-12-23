<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Check, Minus } from '@lucide/vue'
import { Checkbox } from '@panova/ui/components/ui/checkbox'
import { cn } from '@panova/ui/lib/cn'

// 带半选态的勾选框，用于全选
defineOptions({ name: 'TriStateCheckbox' })

const props = defineProps<{
  /** 追加到勾选框的样式类 */
  class?: HTMLAttributes['class']
}>()

/** 勾选状态：勾选、未勾选或半选 */
const checked = defineModel<boolean | 'indeterminate'>({ default: false })
</script>

<template>
  <!-- 半选态与勾选态同样实心，图标换成减号，否则部分选中看起来像全选 -->
  <Checkbox
    v-model="checked"
    :class="cn('data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary data-[state=indeterminate]:text-primary-foreground', props.class)"
  >
    <Minus v-if="checked === 'indeterminate'" class="size-3" />
    <Check v-else class="size-4" />
  </Checkbox>
</template>
