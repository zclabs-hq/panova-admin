<script setup lang="ts">
import type { UseUserPageReturn } from '../composables/useUserPage'
import { Plus, Trash } from '@lucide/vue'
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
import { ResponsiveTabs } from '@panova/ui/components/ui-ext/responsive-tabs'
import { Button } from '@panova/ui/components/ui/button'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 平台用户列表：筛选、工具栏、分页表格和行操作
defineOptions({ name: 'PlatformUserTable' })

const props = defineProps<Props>()

const { t } = useI18n()

/** 操作入口按当前身份的权限码显示 */
const authStore = useAuthStore()

interface Props {
  /** 平台用户分页、筛选和操作状态 */
  ctx: UseUserPageReturn
}

/** 当前平台用户的服务端表格 */
const table = computed(() => props.ctx.table)

/**
 * 按已应用条件刷新平台用户列表
 */
function handleSearch() {
  void table.value.refresh()
}

/**
 * 恢复平台用户表格的默认搜索状态
 */
function handleReset() {
  void table.value.reset()
}

/** 页面要求始终存在的表格筛选上下文 */
const tableFilter = computed(() => {
  if (table.value.tableFilter == null) {
    throw new Error(t('page.system.user.tableFilterRequired'))
  }
  return table.value.tableFilter
})

/** 用户列表请求中的加载状态 */
const loading = computed(() => table.value.loading.value)
</script>

<template>
  <DataTableRoot
    class="h-full flex-1"
  >
    <template #filter>
      <DataTableFilter
        class="min-w-0"
        :ctx="tableFilter"
        embedded
        @search="handleSearch"
        @reset="handleReset"
      />
    </template>

    <template #toolbar>
      <DataTableToolbar
        :table="table.table"
        :loading="loading"
        :table-filter="tableFilter"
        show-global-filter
        show-clear-filters
        @refresh="table.refresh"
      >
        <template #actions>
          <div class="row gap-tight">
            <Button
              v-if="authStore.hasPerm('sys:user:create')"
              size="sm"
              @click="props.ctx.handleCreate"
            >
              <Plus class="size-4" />
              {{ t('common.create') }}
            </Button>
            <ResponsiveTabs
              :model-value="props.ctx.scope.tab.value"
              :options="props.ctx.scope.options.value"
              :label="t('page.system.user.scope')"
              dropdown-class="w-28"
              @update:model-value="props.ctx.scope.change"
            />
          </div>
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
          :actions="props.ctx.rowActions.value"
          class="justify-center"
        >
          <template #action-delete="action">
            <DataTableRowActionPopover :action="action" :ctx="props.ctx.remove.rowPopover(row)" />
          </template>
        </DataTableRowActions>
      </template>

      <template #context-menu="{ row }">
        <DataTableRowContextMenu
          :row="row"
          :actions="props.ctx.rowActions.value"
        />
      </template>
    </DataTableTable>

    <!-- 勾选行后浮出的批量删除条 -->
    <DataTableBulkActions :table="table.table">
      <DataTableBulkActionPopover
        v-if="authStore.hasPerm('sys:user:delete')"
        :ctx="props.ctx.remove.selectedPopover"
        :label="t('common.delete')"
        :icon="Trash"
        destructive
      />
    </DataTableBulkActions>

    <template #pagination>
      <DataTablePagination :table="table.table" :loading="loading" />
    </template>
  </DataTableRoot>
</template>
