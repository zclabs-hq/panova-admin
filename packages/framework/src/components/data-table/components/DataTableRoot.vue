<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '@panova/ui/lib/cn'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useEventListener, useScrollLock } from '@vueuse/core'
import { provide, useId, watch } from 'vue'
import { DATA_TABLE_BULK_ANCHOR_KEY, DATA_TABLE_MAXIMIZE_KEY } from '../utils/tokens'

// 数据表格根容器
defineOptions({ name: 'DataTableRoot' })

const props = withDefaults(defineProps<Props>(), {
  bordered: true,
  surface: 'page',
})

/** 表格根布局将筛选、工具栏、主体和分页交给调用方 */
defineSlots<{
  /** 表格上方的筛选条件 */
  filter?: () => unknown
  /** 筛选与表格之间的操作栏 */
  toolbar?: () => unknown
  /** 表格主体 */
  default?: () => unknown
  /** 表格底部的分页控件 */
  pagination?: () => unknown
}>()

interface Props {
  /** 页面表格使用页面底色；嵌入卡片或面板时使用内容底色 */
  surface?: 'page' | 'card'
  /** 是否为表格内容区包裹外层边框 */
  bordered?: boolean
  /** 根容器额外 class */
  class?: HTMLAttributes['class']
  /** 内容区容器额外 class；内容区默认占满根容器的剩余高度 */
  contentClass?: HTMLAttributes['class']
}

/** 全屏状态统一使用项目的布尔状态封装 */
const { state: isMaximized, toggle: toggleMaximized } = useBoolean()

provide(DATA_TABLE_MAXIMIZE_KEY, {
  isMaximized,
  toggleMaximized,
})

/** 批量操作条的挂载点 id，放在内容区底部 */
const bulkAnchorId = useId()

provide(DATA_TABLE_BULK_ANCHOR_KEY, `#${bulkAnchorId}`)

/** 全屏时锁定背景页面滚动，组件卸载时由 useScrollLock 自动恢复 */
const isBodyScrollLocked = useScrollLock(() => document.body)

watch(isMaximized, (maximized) => {
  isBodyScrollLocked.value = maximized
})

// 按 Esc 退出全屏；如果弹窗已经处理这个按键，表格不再重复处理
useEventListener(document, 'keydown', (event) => {
  if (isMaximized.value && event.key === 'Escape' && !event.defaultPrevented) {
    toggleMaximized()
  }
})
</script>

<template>
  <!-- 表格根容器：从上到下摆工具栏、表格内容区、分页，并管全屏 -->
  <div
    :class="cn(
      'data-table-root col min-h-0 gap-tight bg-table-surface',
      props.surface === 'card' ? '[--data-table-surface:var(--card)]' : '[--data-table-surface:var(--background)]',
      isMaximized && 'fixed inset-0 z-50 p-base',
      props.class,
    )"
  >
    <!-- 筛选区由业务页面组合筛选栏 -->
    <slot name="filter" />

    <!-- 工具栏：业务操作与表格工具 -->
    <slot name="toolbar" />

    <!-- 表格内容区；底部留批量操作条的挂载点，勾选后浮在表格内，不盖住分页 -->
    <div :class="cn('relative flex min-h-0 flex-1 overflow-hidden rounded-md bg-table-surface', props.bordered && 'border', props.contentClass)">
      <slot />
      <div :id="bulkAnchorId" class="pointer-events-none absolute inset-x-0 bottom-base z-20 row-center px-base" />
    </div>

    <!-- 分页 -->
    <slot name="pagination" />
  </div>
</template>
