<script setup lang="ts">
import { InputGroup as BaseInputGroup } from '@panova/ui/components/ui/input-group'
import { INPUT_GROUP_LABEL_KEY } from '@panova/ui/composables/useInputGroupLabel'
import { provide, ref, toRef } from 'vue'
import InputGroupLabel from './InputGroupLabel.vue'

// 左侧标题和组内控件的读屏名称共用同一个字段名
defineOptions({ name: 'InputGroup' })

const props = defineProps<{
  /** 固定标题，左侧为字段选择器时省略 */
  label?: string
}>()

provide(INPUT_GROUP_LABEL_KEY, {
  label: toRef(props, 'label'),
  fieldLabel: ref<string>(),
})
</script>

<template>
  <BaseInputGroup>
    <InputGroupLabel v-if="props.label">
      {{ props.label }}
    </InputGroupLabel>
    <slot />
  </BaseInputGroup>
</template>
