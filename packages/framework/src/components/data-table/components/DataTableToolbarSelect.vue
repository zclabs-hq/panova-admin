<script setup lang="ts" generic="TValue extends string">
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { HTMLAttributes } from 'vue'
import { InputGroupLabel, InputGroupSelect } from '@panova/ui/components/ui-ext/input-group'
import { InputGroup } from '@panova/ui/components/ui/input-group'
import { cn } from '@panova/ui/lib/cn'
import { useI18n } from 'vue-i18n'

// 表格工具栏里带标题的下拉筛选，选择后回传收窄过的查询值，由页面决定怎么写回查询条件
defineOptions({ name: 'DataTableToolbarSelect' })

const props = defineProps<{
  /** 筛选标题，同时用作读屏名称和占位文案 */
  label: string
  /** 当前查询值，空串表示不限 */
  modelValue: Nullish<TValue | ''>
  /** 可选项 */
  options: SelectOption[]
  /** 把选择器回传的值收窄成查询字段的取值，认不出的值返回空串 */
  parse: (value: unknown) => TValue | ''
  /** 宽度等外层样式，默认 w-48 */
  class?: HTMLAttributes['class']
}>()

const emit = defineEmits<{
  /** 收窄后的查询值，清空时为空串 */
  'update:modelValue': [value: TValue | '']
}>()

const { t } = useI18n()
</script>

<template>
  <InputGroup :class="cn('w-48 max-w-full', props.class)">
    <InputGroupLabel>{{ props.label }}</InputGroupLabel>
    <InputGroupSelect
      :aria-label="props.label"
      :model-value="props.modelValue"
      :options="props.options"
      :placeholder="t('fields.selectPlaceholder', { label: props.label })"
      @update:model-value="(value) => emit('update:modelValue', props.parse(value))"
    />
  </InputGroup>
</template>
