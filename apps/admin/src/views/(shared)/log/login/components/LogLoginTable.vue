<script setup lang="ts">
import type { UseLogLoginPageReturn } from '../composables/useLogLoginPage'
import {
  DataTablePagination,
  DataTableRoot,
  DataTableRowActions,
  DataTableRowContextMenu,
  DataTableTable,
  DataTableToolbar,
} from '@panova/framework/components/data-table'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, LOG_RESULT } from '@panova/framework/enums'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { computed } from 'vue'
import { LogResultBadge, LogTraceLink } from '../../components'
import LogLoginSearch from './LogLoginSearch.vue'

// 展示登录记录，提供筛选、分页和查看入口
defineOptions({ name: 'LogLoginTable' })

const props = defineProps<{
  /** 页面提供的查询状态和交互方法 */
  ctx: UseLogLoginPageReturn
}>()

/** 登录日志动作字典 */
const loginActionDict = useDict(DICT_TYPE.LOG_LOGIN_ACTION)

/** 登录设备字典 */
const deviceDict = useDict(DICT_TYPE.LOGIN_DEVICE)

/** 登录日志的表格、分页和筛选状态 */
const table = computed(() => props.ctx.table)
</script>

<template>
  <DataTableRoot
    class="h-full flex-1"
  >
    <template #filter>
      <LogLoginSearch :ctx="props.ctx" />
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
      <template #cell-action="{ row }">
        <span :class="[BADGE_BASE_CLASS, TONE_CLASS.muted]">
          {{ loginActionDict.label(row.action) }}
        </span>
      </template>
      <template #cell-result="{ row }">
        <LogResultBadge
          :result="row.result"
          :class="(row.result === LOG_RESULT.FAILURE || row.result === LOG_RESULT.REJECTED) && 'font-semibold'"
        />
      </template>
      <template #cell-device="{ row }">
        {{ deviceDict.label(row.loginDevice) }}
      </template>
      <template #cell-traceId="{ row }">
        <LogTraceLink
          :trace-id="row.traceId"
          page="login"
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
