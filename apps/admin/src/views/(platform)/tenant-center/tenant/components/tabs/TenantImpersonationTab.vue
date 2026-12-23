<script setup lang="ts">
import type { TenantResult } from '@panova/framework/service/api'
import {
  DataTablePagination,
  DataTableRoot,
  DataTableRowActions,
  DataTableRowContextMenu,
  DataTableTable,
  DataTableToolbar,
} from '@panova/framework/components/data-table'
import { ConfirmDialog } from '@panova/framework/components/form'
import { toRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useTenantImpersonation } from '../../composables/useTenantImpersonation'

// 租户代入访问记录：列出每次代入，进行中的代入可以撤销
defineOptions({ name: 'TenantImpersonationTab' })

const props = defineProps<Props>()

interface Props {
  /** 正在管理的租户，限定代入会话查询范围 */
  tenant: TenantResult
}

const { t } = useI18n()

/** 随父组件切换的当前租户 */
const tenant = toRef(props, 'tenant')

/** 按当前租户查询代入会话 */
const ctx = useTenantImpersonation({
  tenantId: () => tenant.value.id,
})
</script>

<template>
  <DataTableRoot surface="card" class="h-full min-h-0">
    <template #toolbar>
      <DataTableToolbar
        :table="ctx.table.table"
        :loading="ctx.table.loading.value"
        @refresh="ctx.table.refresh"
      />
    </template>

    <DataTableTable
      :table="ctx.table.table"
      :loading="ctx.table.loading.value"
      @refresh="ctx.table.refresh"
    >
      <template #cell-actions="{ row }">
        <DataTableRowActions
          :row="row"
          :actions="ctx.rowActions.value"
          class="justify-center"
        />
      </template>

      <template #context-menu="{ row }">
        <DataTableRowContextMenu :row="row" :actions="ctx.rowActions.value" />
      </template>
    </DataTableTable>

    <template #pagination>
      <DataTablePagination :table="ctx.table.table" :loading="ctx.table.loading.value" />
    </template>

    <ConfirmDialog
      :ctx="ctx.revoke.dialog"
      :title="t('page.system.tenant.impersonation.revoke')"
    />
  </DataTableRoot>
</template>
