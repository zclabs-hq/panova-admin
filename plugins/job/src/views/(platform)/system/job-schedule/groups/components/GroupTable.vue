<script setup lang="ts">
import type { UseGroupPageReturn } from '../composables/useGroupPage'
import {
  DataTablePagination,
  DataTableRoot,
  DataTableRowActionPopover,
  DataTableRowActions,
  DataTableRowContextMenu,
  DataTableTable,
  DataTableToolbar,
} from '@panova/framework/components/data-table'
import { useAuthStore } from '@panova/framework/stores/auth'
import { Button } from '@panova/ui/components/ui/button'
import { useI18n } from 'vue-i18n'
import GroupSearch from './GroupSearch.vue'

// 执行器分页表格和工具栏
defineOptions({ name: 'GroupTable' })

const props = defineProps<{
  /** 当前执行器页面状态 */
  ctx: UseGroupPageReturn
}>()

const { t } = useI18n()

/** 操作入口按当前身份的权限码显示 */
const authStore = useAuthStore()
</script>

<template>
  <DataTableRoot class="min-h-0 flex-1">
    <template #filter>
      <GroupSearch :ctx="props.ctx" />
    </template>

    <template #toolbar>
      <DataTableToolbar
        :table="props.ctx.table.table"
        :loading="props.ctx.table.loading.value"
        @refresh="props.ctx.table.refresh"
      >
        <template #actions>
          <Button v-if="authStore.hasPerm('job:executor:create')" size="sm" @click="props.ctx.handleOpenCreateSheet">
            {{ t('page.job.createExecutor') }}
          </Button>
        </template>
      </DataTableToolbar>
    </template>

    <DataTableTable
      :table="props.ctx.table.table"
      :loading="props.ctx.table.loading.value"
      @refresh="props.ctx.table.refresh"
    >
      <template #cell-actions="{ row }">
        <DataTableRowActions
          :row="row"
          :actions="props.ctx.rowActions.value"
          class="justify-center"
        >
          <template #action-delete="action">
            <DataTableRowActionPopover :action="action" :ctx="props.ctx.remove.rowPopover(row)" />
          </template>
        </DataTableRowActions>
      </template>

      <template #context-menu="{ row }">
        <DataTableRowContextMenu :row="row" :actions="props.ctx.rowActions.value" />
      </template>
    </DataTableTable>

    <template #pagination>
      <DataTablePagination :table="props.ctx.table.table" :loading="props.ctx.table.loading.value" />
    </template>
  </DataTableRoot>
</template>
