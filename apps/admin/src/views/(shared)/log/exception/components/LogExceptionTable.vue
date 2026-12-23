<script setup lang="ts">
import type { UseLogExceptionPageReturn } from '../composables/useLogExceptionPage'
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
import { LogTraceLink } from '../../components'
import LogExceptionModeSwitch from './LogExceptionModeSwitch.vue'
import LogExceptionSearch from './LogExceptionSearch.vue'

// 展示异常分组或逐条记录，提供视图切换、筛选和查看入口
defineOptions({ name: 'LogExceptionTable' })

const props = defineProps<{
  /** 页面提供的查询状态和交互方法 */
  ctx: UseLogExceptionPageReturn
}>()

/** 异常类型字典 */
const exceptionTypeDict = useDict(DICT_TYPE.LOG_EXCEPTION_TYPE)

/** 当前是否展示异常分组 */
const showingGroup = computed(() => props.ctx.listMode.value === 'group')
</script>

<template>
  <DataTableRoot
    class="h-full flex-1"
  >
    <template #filter>
      <LogExceptionSearch :ctx="props.ctx" />
    </template>
    <template #toolbar>
      <DataTableToolbar
        v-if="showingGroup"
        :table="props.ctx.groupTable.table"
        :loading="props.ctx.groupTable.loading.value"
        @refresh="props.ctx.groupTable.refresh"
      >
        <template #actions>
          <LogExceptionModeSwitch :mode="props.ctx.listMode.value" @change="props.ctx.setListMode" />
        </template>
      </DataTableToolbar>
      <DataTableToolbar
        v-else
        :table="props.ctx.timeTable.table"
        :loading="props.ctx.timeTable.loading.value"
        @refresh="props.ctx.timeTable.refresh"
      >
        <template #actions>
          <LogExceptionModeSwitch :mode="props.ctx.listMode.value" @change="props.ctx.setListMode" />
        </template>
      </DataTableToolbar>
    </template>
    <DataTableTable
      v-if="showingGroup"
      :table="props.ctx.groupTable.table"
      :loading="props.ctx.groupTable.loading.value"
      @refresh="props.ctx.groupTable.refresh"
    >
      <template #cell-exceptionType="{ row }">
        <span :class="[BADGE_BASE_CLASS, TONE_CLASS.muted]">
          {{ exceptionTypeDict.label(row.exceptionType) }}
        </span>
      </template>
      <template #cell-actions="{ row }">
        <DataTableRowActions
          :row="row"
          :actions="props.ctx.groupRowActions.value"
          class="justify-center"
        />
      </template>

      <template #context-menu="{ row }">
        <DataTableRowContextMenu :row="row" :actions="props.ctx.groupRowActions.value" />
      </template>
    </DataTableTable>
    <DataTableTable
      v-else
      :table="props.ctx.timeTable.table"
      :loading="props.ctx.timeTable.loading.value"
      @refresh="props.ctx.timeTable.refresh"
    >
      <template #cell-exceptionType="{ row }">
        <span :class="[BADGE_BASE_CLASS, TONE_CLASS.muted]">
          {{ exceptionTypeDict.label(row.exceptionType) }}
        </span>
      </template>
      <template #cell-traceId="{ row }">
        <LogTraceLink :trace-id="row.traceId" page="exception" :from="props.ctx.appliedRange.value.from" :until="props.ctx.appliedRange.value.to" />
      </template>
      <template #cell-actions="{ row }">
        <DataTableRowActions
          :row="row"
          :actions="props.ctx.timeRowActions.value"
          class="justify-center"
        />
      </template>

      <template #context-menu="{ row }">
        <DataTableRowContextMenu :row="row" :actions="props.ctx.timeRowActions.value" />
      </template>
    </DataTableTable>
    <template #pagination>
      <DataTablePagination
        v-if="showingGroup"
        :table="props.ctx.groupTable.table"
        :loading="props.ctx.groupTable.loading.value"
      />
      <DataTablePagination
        v-else
        :table="props.ctx.timeTable.table"
        :loading="props.ctx.timeTable.loading.value"
      />
    </template>
  </DataTableRoot>
</template>
