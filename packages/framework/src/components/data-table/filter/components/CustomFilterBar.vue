<script setup lang="ts">
import type { VNode } from 'vue'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useViewport } from '@panova/utils/composables/useViewport'
import { Comment, Fragment, isVNode } from 'vue'
import { FILTER_NARROW_FIELD_LIMIT } from '../constants'
import FilterBarActions from './FilterBarActions.vue'

// custom 档：页面用插槽手写两三条件，不读后端筛选字段注册
defineOptions({ name: 'CustomFilterBar' })

const emit = defineEmits<{
  /** 请求页面应用自定义筛选 */
  search: []
  /** 请求页面重置自定义筛选 */
  reset: []
}>()

/** 页面手写的筛选条件 */
const slots = defineSlots<{
  /** 手写的筛选字段，窄屏超出默认数量的部分收起 */
  default?: () => VNode[]
}>()

/** 窄屏收起的条件是否展开 */
const { state: expanded, toggle: toggleExpanded } = useBoolean()

/** 筛选栏在移动端单列排列，每个条件独占一行 */
const { isMobile: isNarrow } = useViewport()

/**
 * 展开插槽实际渲染的条件节点，v-if 未渲染的注释节点不算，v-for 产生的片段逐个展开
 * @param nodes 插槽返回的节点
 */
function flattenFieldNodes(nodes: VNode[]): VNode[] {
  return nodes.flatMap((node) => {
    if (node.type === Comment) {
      return []
    }
    if (node.type === Fragment && Array.isArray(node.children)) {
      return flattenFieldNodes(node.children.filter(isVNode))
    }
    return [node]
  })
}

/** 插槽内容随渲染变化，所以在模板里调用；窄屏条件超过默认数量且未展开时只渲染前几项 */
function visibleFieldNodes(): VNode[] {
  const nodes = flattenFieldNodes(slots.default?.() ?? [])

  return isNarrow.value && !expanded.value && nodes.length > FILTER_NARROW_FIELD_LIMIT
    ? nodes.slice(0, FILTER_NARROW_FIELD_LIMIT)
    : nodes
}

/** 窄屏下条件超过默认数量时显示展开按钮 */
function needsNarrowCollapse() {
  return isNarrow.value && flattenFieldNodes(slots.default?.() ?? []).length > FILTER_NARROW_FIELD_LIMIT
}
</script>

<template>
  <div class="flex w-full flex-wrap items-start gap-tight">
    <div class="table-filter-grid flex-1 basis-3xl">
      <component :is="node" v-for="(node, index) in visibleFieldNodes()" :key="node.key ?? index" />
    </div>

    <FilterBarActions
      :collapsible="needsNarrowCollapse()"
      :expanded="expanded"
      @toggle="toggleExpanded"
      @search="emit('search')"
      @reset="emit('reset')"
    />
  </div>
</template>
