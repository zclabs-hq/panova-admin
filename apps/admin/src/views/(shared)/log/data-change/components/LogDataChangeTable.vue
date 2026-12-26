<script setup lang="ts">
import type { UseLogDataChangePageReturn } from '../composables/useLogDataChangePage'
import {
  DataTablePagination,
  DataTableRoot,
  DataTableRowActions,
  DataTableRowContextMenu,
  DataTableTable,
  DataTableToolbar,
} from '@panova/framework/components/data-table'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE } from '@panova/framework/enums'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { computed } from 'vue'
import { LogSourceBadge, LogTraceLink } from '../../components'
import LogDataChangeSearch from './LogDataChangeSearch.vue'

// 展示数据变更记录，提供筛选、分页和查看入口
defineOptions({ name: 'LogDataChangeTable' })

const props = defineProps<{
  /** 页面提供的查询状态和交互方法 */
  ctx: UseLogDataChangePageReturn
}>()

/** 数据变更类型字典 */
const changeKindDict = useDict(DICT_TYPE.LOG_CHANGE_KIND)

/** 数据变更的表格、分页和筛选状态 */
const table = computed(() => props.ctx.table)
</script>

<template>
  <DataTableRoot
    class="h-full flex-1"
  >
    <template #filter>
      <LogDataChangeSearch :ctx="props.ctx" />
    </template>
    <template #toolbar>
      <DataTableToolbar
        :table="table.table"
        :loading="table.loading.value"
        @refresh="table.refresh"
      />
    </template>
    <DataTableTable
      fill-column="traceId"
      :table="table.table"
      :loading="table.loading.value"
      @refresh="table.refresh"
    >
      <template #cell-changeKind="{ row }">
        <span :class="[BADGE_BASE_CLASS, TONE_CLASS.muted]">
          {{ changeKindDict.label(row.changeKind) }}
        </span>
      </template>
      <template #cell-source="{ row }">
        <LogSourceBadge :source="row.source" />
      </template>
      <template #cell-traceId="{ row }">
        <LogTraceLink
          :trace-id="row.traceId"
          page="data-change"
          :from="props.ctx.appliedRange.value.from"
          :until="props.ctx.appliedRange.value.to"
        />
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
