<script setup lang="ts">
import { computed } from 'vue'
import { getSlotDefinitions, hasPluginSlotPermission } from '../slots'

/** 声明式扩展槽组件参数 */
interface Props {
  /** 扩展槽名称，对应插件 `slots` 中声明的 `slot` */
  name: string
  /** 传给槽位内部组件的业务数据 */
  slotProps?: Record<string, unknown>
}

// 声明式扩展槽容器：按槽位名称渲染已启用且有权限访问的插件组件
defineOptions({ name: 'PluginSlot' })

const props = defineProps<Props>()

/** 当前槽位满足权限与展示条件、并已排好序的插件组件列表 */
const definitions = computed(() =>
  getSlotDefinitions(props.name, props.slotProps)
    .filter(definition => hasPluginSlotPermission(definition.permission)),
)
</script>

<template>
  <template v-for="definition in definitions" :key="definition.key">
    <component :is="definition.component" v-bind="{ ...definition.props, ...props.slotProps }" />
  </template>
</template>
