<script setup lang="ts" generic="TRow">
import type { DataTableRowAction } from '../types'
import { ContextMenuGroup } from '@panova/ui/components/ui/context-menu'
import DataTableRowActionMenu from './DataTableRowActionMenu.vue'

// 数据表格行右键菜单
defineOptions({ name: 'DataTableRowContextMenu' })

const props = defineProps<Props>()

interface Props {
  /** 当前行原始数据 */
  row: TRow
  /** 右键菜单操作配置数组 */
  actions: DataTableRowAction<TRow>[]
}

/**
 * 右键菜单复用行操作配置
 *
 * @param action 用户在右键菜单里选择的行操作
 * @param event 菜单项触发的选择事件
 */
async function handleSelect(action: DataTableRowAction<TRow>, event: Event) {
  await action.onClick?.(props.row, event)
}
</script>

<template>
  <!-- 行右键菜单项：复用行操作配置，有子项的展开成二级菜单 -->
  <ContextMenuGroup>
    <DataTableRowActionMenu :row="props.row" :actions="props.actions" menu="context" @select="handleSelect" />
  </ContextMenuGroup>
</template>
