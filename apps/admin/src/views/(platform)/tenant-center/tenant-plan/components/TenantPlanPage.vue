<script setup lang="ts">
import { Plus } from '@lucide/vue'
import {
  DataTablePagination,
  DataTableRoot,
  DataTableRowActionPopover,
  DataTableRowActions,
  DataTableRowContextMenu,
  DataTableTable,
  DataTableToolbar,
} from '@panova/framework/components/data-table'
import { ConfirmDialog } from '@panova/framework/components/form'
import { PageMain } from '@panova/framework/components/page'
import { useAuthStore } from '@panova/framework/stores/auth'
import { Button } from '@panova/ui/components/ui/button'
import { useI18n } from 'vue-i18n'
import { useTenantPlanPage } from '../composables/useTenantPlanPage'
import TenantPlanOperateSheet from './TenantPlanOperateSheet.vue'

// 平台维护套餐，创建租户时直接选择
defineOptions({ name: 'TenantPlanPage' })

const { t } = useI18n()

/** 套餐页面的操作权限 */
const auth = useAuthStore()

/** 套餐列表与编辑上下文 */
const ctx = useTenantPlanPage()

/** 套餐表格状态 */
const table = ctx.page.table

/** 按套餐名称筛选 */
const keyword = table.bindSearchField('name')
</script>

<template>
  <PageMain>
    <DataTableRoot class="h-full flex-1">
      <template #toolbar>
        <DataTableToolbar v-model:search="keyword" :table="table.table" :loading="table.loading.value" @search="table.search" @refresh="table.refresh">
          <template #actions>
            <Button v-if="auth.hasPerm('sys:tenant-plan:create')" size="sm" @click="ctx.page.form.handleOpenCreateSheet()">
              <Plus class="size-4" aria-hidden="true" />{{ t('tenantPlan.create') }}
            </Button>
          </template>
        </DataTableToolbar>
      </template>
      <DataTableTable :table="table.table" :loading="table.loading.value" fill-column="description" @refresh="table.refresh">
        <template #cell-actions="{ row }">
          <DataTableRowActions :row="row" :actions="ctx.rowActions.value" class="justify-center">
            <template #action-delete="action">
              <DataTableRowActionPopover :action="action" :ctx="ctx.page.remove.rowPopover(row)" />
            </template>
          </DataTableRowActions>
        </template>

        <template #context-menu="{ row }">
          <DataTableRowContextMenu :row="row" :actions="ctx.rowActions.value" />
        </template>
      </DataTableTable>
      <template #pagination>
        <DataTablePagination :table="table.table" :loading="table.loading.value" />
      </template>
    </DataTableRoot>
    <TenantPlanOperateSheet :ctx="ctx" />
    <ConfirmDialog :ctx="ctx.page.remove.dialog" :title="t('common.delete')" />
  </PageMain>
</template>
