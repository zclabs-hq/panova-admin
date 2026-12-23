<script setup lang="ts">
import type { UseTenantUserTabReturn } from '../../composables/useTenantUserTab'
import { UserPlus } from '@lucide/vue'
import {
  DataTablePagination,
  DataTableRoot,
  DataTableRowActionPopover,
  DataTableRowActions,
  DataTableRowContextMenu,
  DataTableTable,
  DataTableToolbar,
} from '@panova/framework/components/data-table'
import { ConfirmDialog, PasswordResultDialog } from '@panova/framework/components/form'
import { useAuthStore } from '@panova/framework/stores/auth'
import { Button } from '@panova/ui/components/ui/button'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import TenantUserAddDialog from '../TenantUserAddDialog.vue'
import TenantUserImpersonateDialog from '../TenantUserImpersonateDialog.vue'
import TenantUserSearch from '../TenantUserSearch.vue'

// 租户详情的成员标签页：成员表格，能改状态、移除和代入登录
defineOptions({ name: 'TenantUserTab' })

const props = defineProps<{
  /** 当前租户成员查询与操作状态 */
  ctx: UseTenantUserTabReturn
}>()

const { t } = useI18n()

/** 当前租户成员的数据表格 */
const table = computed(() => props.ctx.table)

/** 成员列表请求中的加载状态 */
const loading = computed(() => table.value.loading.value)

/** 成员操作权限使用当前身份判断 */
const authStore = useAuthStore()
</script>

<template>
  <div class="col h-full min-h-0">
    <DataTableRoot
      surface="card"
      class="h-full flex-1"
    >
      <!-- 工具栏：成员搜索栏和表格操作 -->
      <template #toolbar>
        <div class="col shrink-0 gap-tight">
          <TenantUserSearch :ctx="props.ctx" />
          <DataTableToolbar
            :table="table.table"
            :loading="loading"
            @refresh="table.refresh"
          >
            <template v-if="authStore.hasPerm('sys:tenant-user:add')" #actions>
              <Button size="sm" @click="props.ctx.add.handleOpenDialog()">
                <UserPlus class="size-4" />
                {{ t('page.system.tenant.userTable.add') }}
              </Button>
            </template>
          </DataTableToolbar>
        </div>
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
            <template #action-remove="action">
              <DataTableRowActionPopover :action="action" :ctx="props.ctx.remove.rowPopover(row)" />
            </template>
          </DataTableRowActions>
        </template>

        <template #context-menu="{ row }">
          <DataTableRowContextMenu :row="row" :actions="props.ctx.rowActions.value" />
        </template>
      </DataTableTable>

      <template #pagination>
        <DataTablePagination :table="table.table" :loading="loading" />
      </template>
    </DataTableRoot>

    <!-- 弹层：移除确认（移动端折叠菜单使用）、改状态确认、重置密码、加入成员、代入登录弹窗 -->
    <ConfirmDialog
      :ctx="props.ctx.remove.dialog"
      :title="t('page.system.tenant.userTable.removeTitle')"
      :ok-text="t('page.system.tenant.userTable.remove')"
    />
    <ConfirmDialog
      :ctx="props.ctx.status.dialog"
      :title="t('common.confirm')"
      :destructive="false"
    />
    <ConfirmDialog
      :ctx="props.ctx.resetPassword.dialog"
      :title="t('page.system.tenant.userTable.resetPassword')"
      :destructive="false"
    />
    <TenantUserAddDialog :ctx="props.ctx.add" />
    <PasswordResultDialog :ctx="props.ctx.resetPassword.result" />
    <TenantUserImpersonateDialog :ctx="props.ctx.impersonate" />
  </div>
</template>
