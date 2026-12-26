<script setup lang="ts">
import { Textarea as BaseTextarea } from '@panova/ui/components/ui/textarea'
import { useFieldPlaceholder } from '@panova/ui/composables/useFieldPlaceholder'

// 多行输入与单行输入共用字段提示，行数和样式交给基础组件
defineOptions({ name: 'Textarea' })

const props = defineProps<{
  /** 多行文本内容 */
  modelValue?: string | number
  /** 自定义提示，未传时按字段名生成 */
  placeholder?: string
}>()

const emit = defineEmits<{
  /** 原样转发输入值 */
  'update:modelValue': [value: string | number]
}>()

/** 文本为空时显示的输入提示 */
const placeholder = useFieldPlaceholder('input', props)
</script>

<template>
  <BaseTextarea
    :model-value="props.modelValue"
    :placeholder="placeholder"
    @update:model-value="value => emit('update:modelValue', value)"
  />
</template>
