<script setup lang="ts">
import type { UseLogApiPageReturn } from '../composables/useLogApiPage'
import {
  DataTablePagination,
  DataTableRoot,
  DataTableRowActions,
  DataTableRowContextMenu,
  DataTableTable,
  DataTableToolbar,
} from '@panova/framework/components/data-table'
import { computed } from 'vue'
import { LogResultBadge } from '../../components'
import LogApiSearch from './LogApiSearch.vue'

// 展示接口调用记录，提供筛选、分页和查看入口
defineOptions({ name: 'LogApiTable' })

const props = defineProps<{
  /** 页面提供的查询状态和交互方法 */
  ctx: UseLogApiPageReturn
}>()

/** 接口日志的表格、分页和筛选状态 */
const table = computed(() => props.ctx.table)
</script>

<template>
  <DataTableRoot
    class="h-full flex-1"
  >
    <template #filter>
      <LogApiSearch :ctx="props.ctx" />
    </template>
    <template #toolbar>
      <DataTableToolbar
        :table="table.table"
        :loading="table.loading.value"
        @refresh="table.refresh"
      />
    </template>
    <DataTableTable
      :table="table.table"
      :loading="table.loading.value"
      @refresh="table.refresh"
    >
      <template #cell-result="{ row }">
        <LogResultBadge :result="row.result" />
      </template>
      <template #cell-actions="{ row }">
        <DataTableRowActions
          :row="row"
          :actions="props.ctx.rowActions.value"
          class="justify-center"
        />
      </template>

      <template #context-menu="{ row }">
        <DataTableRowContextMenu :row="row" :actions="props.ctx.rowActions.value" />
      </template>
    </DataTableTable>
    <template #pagination>
      <DataTablePagination
        :table="table.table"
        :loading="table.loading.value"
      />
    </template>
  </DataTableRoot>
</template>
