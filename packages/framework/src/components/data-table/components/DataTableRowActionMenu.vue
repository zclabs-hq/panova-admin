<script setup lang="ts" generic="TRow">
import type { Component } from 'vue'
import type { DataTableRowAction } from '../types'
import {
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from '@panova/ui/components/ui/context-menu'
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from '@panova/ui/components/ui/dropdown-menu'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@panova/ui/components/ui/tooltip'
import { cn } from '@panova/ui/lib/cn'
import { computed } from 'vue'
import { getRowActionDisabledState, getRowActionTitle, getVisibleRowActions } from '../utils/row-action'

// 行操作在下拉菜单或右键菜单里的菜单项：有子项的展开成二级菜单，带禁用原因的项悬停显示原因
defineOptions({ name: 'DataTableRowActionMenu' })

const props = defineProps<Props>()

const emit = defineEmits<{
  /** 选中可用的菜单项；带禁用原因的项不触发，菜单保持打开 */
  select: [action: DataTableRowAction<TRow>, event: Event]
}>()

interface Props {
  /** 当前行原始数据 */
  row: TRow
  /** 行操作配置，按当前行过滤隐藏项后渲染 */
  actions: DataTableRowAction<TRow>[]
  /** 所在菜单：`dropdown` 为行操作的下拉，`context` 为右键菜单 */
  menu: 'dropdown' | 'context'
}

/** 一种菜单用到的基础组件和样式 */
interface MenuParts {
  /** 菜单项 */
  item: Component
  /** 分隔线 */
  separator: Component
  /** 二级菜单容器 */
  sub: Component
  /** 二级菜单触发项 */
  subTrigger: Component
  /** 二级菜单内容 */
  subContent: Component
  /** 二级菜单宽度，与所在菜单一致 */
  subContentClass: string
  /** 禁用原因提示弹出的方向，朝菜单外侧 */
  tooltipSide: 'left' | 'right'
}

/** 下拉菜单和右键菜单各自的基础组件 */
const MENU_PARTS: Readonly<Record<Props['menu'], MenuParts>> = Object.freeze({
  dropdown: {
    item: DropdownMenuItem,
    separator: DropdownMenuSeparator,
    sub: DropdownMenuSub,
    subTrigger: DropdownMenuSubTrigger,
    subContent: DropdownMenuSubContent,
    subContentClass: 'w-36',
    tooltipSide: 'left',
  },
  context: {
    item: ContextMenuItem,
    separator: ContextMenuSeparator,
    sub: ContextMenuSub,
    subTrigger: ContextMenuSubTrigger,
    subContent: ContextMenuSubContent,
    subContentClass: 'w-40',
    tooltipSide: 'right',
  },
})

/** ContextMenuItem 没有 `variant`，危险项按下拉菜单的危险样式补上文字和图标颜色 */
const CONTEXT_DESTRUCTIVE_CLASS = 'text-destructive focus:bg-destructive/10 focus:text-destructive dark:focus:bg-destructive/20 *:[svg]:text-destructive!'

/** 当前菜单使用的基础组件 */
const parts = computed(() => MENU_PARTS[props.menu])

/** 按当前行状态筛出的可见操作 */
const visibleActions = computed(() => getVisibleRowActions(props.actions, props.row))

/**
 * 菜单项的属性：下拉菜单用 `variant` 渲染危险色，右键菜单用 class；带原因的禁用只置灰
 *
 * @param action 行操作配置
 * @returns 绑定到菜单项的属性
 */
function getItemBindings(action: DataTableRowAction<TRow>) {
  const state = getRowActionDisabledState(action, props.row)

  // 带原因的禁用不设原生 disabled，悬停仍能显示原因
  const reasonClass = state.reason && 'cursor-not-allowed opacity-50'

  if (props.menu === 'dropdown') {
    return {
      'disabled': state.nativeDisabled,
      'aria-disabled': state.reason ? true : undefined,
      'variant': action.destructive ? 'destructive' : undefined,
      'class': cn(reasonClass, action.class),
    }
  }
  return {
    'disabled': state.nativeDisabled,
    'aria-disabled': state.reason ? true : undefined,
    'class': cn(reasonClass, action.destructive && CONTEXT_DESTRUCTIVE_CLASS, action.class),
  }
}

/**
 * 选中菜单项；带原因的禁用不执行，阻止默认行为让菜单保持打开
 *
 * @param action 用户选中的行操作
 * @param event 菜单项触发的选择事件
 */
function handleSelect(action: DataTableRowAction<TRow>, event: Event) {
  if (getRowActionDisabledState(action, props.row).reason) {
    event.preventDefault()
    return
  }
  emit('select', action, event)
}
</script>

<template>
  <!-- 行操作菜单项：分隔线、二级菜单和单个菜单项按配置顺序排列 -->
  <template v-for="(action, index) in visibleActions" :key="action.key">
    <component :is="parts.separator" v-if="action.separator && index > 0" />

    <!-- 有下级操作：展开成二级菜单 -->
    <component :is="parts.sub" v-if="action.children?.length">
      <component
        :is="parts.subTrigger"
        :disabled="getRowActionDisabledState(action, props.row).disabled"
        :class="action.class"
      >
        <component :is="action.icon" v-if="action.icon" class="size-3.5" aria-hidden="true" />
        <span>{{ getRowActionTitle(action) }}</span>
      </component>
      <component :is="parts.subContent" :class="parts.subContentClass">
        <DataTableRowActionMenu
          :row="props.row"
          :actions="action.children"
          :menu="props.menu"
          @select="(child, event) => emit('select', child, event)"
        />
      </component>
    </component>

    <!-- 单个操作：菜单项保持单行，带禁用原因时悬停在侧边显示原因 -->
    <Tooltip v-else :disabled="!getRowActionDisabledState(action, props.row).reason">
      <TooltipTrigger as-child>
        <component
          :is="parts.item"
          v-bind="getItemBindings(action)"
          @select="(event: Event) => handleSelect(action, event)"
        >
          <component :is="action.icon" v-if="action.icon" class="size-3.5" aria-hidden="true" />
          <span>{{ getRowActionTitle(action) }}</span>
        </component>
      </TooltipTrigger>
      <TooltipContent :side="parts.tooltipSide">
        {{ getRowActionDisabledState(action, props.row).reason }}
      </TooltipContent>
    </Tooltip>
  </template>
</template>
