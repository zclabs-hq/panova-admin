<script setup lang="ts">
import type { UseUserPageReturn } from '../composables/useUserPage'
import { MailPlus, Plus, UserMinus } from '@lucide/vue'
import {
  DataTableBulkActionPopover,
  DataTableBulkActions,
  DataTableFilter,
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
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 租户用户列表：筛选、工具栏、分页表格和行操作
defineOptions({ name: 'UserTable' })

const props = defineProps<Props>()

const { t } = useI18n()

/** 操作入口按当前身份的权限码显示 */
const authStore = useAuthStore()

interface Props {
  /** 工作区用户页面状态 */
  ctx: UseUserPageReturn
}

/** 统一从页面上下文读取表格实例 */
const table = computed(() => props.ctx.table)

/** 应用筛选后按最新查询键刷新列表 */
function handleSearch() {
  void table.value.refresh()
}

/** 恢复页面业务条件、表格状态和基础筛选默认值 */
function handleReset() {
  void table.value.reset()
}

/** 高级筛选是该表格的必需能力，缺失时尽早暴露配置错误 */
const tableFilter = computed(() => {
  if (table.value.tableFilter == null) {
    throw new Error(t('page.system.user.tableFilterRequired'))
  }
  return table.value.tableFilter
})

/** 表格刷新时显示局部加载状态 */
const loading = computed(() => table.value.loading.value)
</script>

<template>
  <DataTableRoot
    class="h-full min-w-0 flex-1"
    content-class="min-w-0"
  >
    <template #filter>
      <div class="col shrink-0 gap-tight">
        <DataTableFilter
          :ctx="tableFilter"
          embedded
          @search="handleSearch"
          @reset="handleReset"
        />
      </div>
    </template>

    <template #toolbar>
      <DataTableToolbar
        :table="table.table"
        :loading="loading"
        :table-filter="tableFilter"
        @refresh="table.refresh"
      >
        <template #actions>
          <Button
            v-if="authStore.hasPerm('sys:user:create')"
            variant="default"
            size="sm"
            @click="props.ctx.operate.handleCreate"
          >
            <Plus class="size-4" />
            {{ t('common.create') }}
          </Button>
          <Button
            v-if="props.ctx.operate.inviteSheet.canInvite.value"
            variant="outline"
            size="sm"
            @click="props.ctx.operate.inviteSheet.handleOpenDialog"
          >
            <MailPlus class="size-4" />
            {{ t('page.system.user.inviteAction') }}
          </Button>
        </template>
      </DataTableToolbar>
    </template>

    <DataTableTable
      :table="table.table"
      :loading="loading"
      @refresh="table.refresh"
    >
      <template #cell-actions="{ row }">
        <DataTableRowActions
          :row="row"
          :actions="props.ctx.operate.rowActions"
          class="justify-center"
        >
          <template #action-delete="action">
            <DataTableRowActionPopover :action="action" :ctx="props.ctx.operate.remove.rowPopover(row)" />
          </template>
        </DataTableRowActions>
      </template>

      <template #context-menu="{ row }">
        <DataTableRowContextMenu :row="row" :actions="props.ctx.operate.rowActions" />
      </template>
    </DataTableTable>

    <!-- 勾选行后浮出的批量操作条：批量移出租户 -->
    <DataTableBulkActions :table="table.table">
      <DataTableBulkActionPopover
        v-if="authStore.hasPerm('sys:user:delete')"
        :ctx="props.ctx.operate.remove.selectedPopover"
        :label="t('page.system.user.removeFromTenant')"
        :icon="UserMinus"
        destructive
      />
    </DataTableBulkActions>

    <template #pagination>
      <DataTablePagination :table="table.table" :loading="loading" />
    </template>
  </DataTableRoot>
</template>
