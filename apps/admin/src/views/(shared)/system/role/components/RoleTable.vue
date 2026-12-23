<script setup lang="ts">
import type { UseRolePageReturn } from '../composables/useRolePage'
import { Plus } from '@lucide/vue'
import {
  DataTablePagination,
  DataTableRoot,
  DataTableRowActions,
  DataTableRowContextMenu,
  DataTableTable,
  DataTableToolbar,
} from '@panova/framework/components/data-table'
import { isEnabled } from '@panova/framework/enums'
import { useAuthStore } from '@panova/framework/stores/auth'
import { Button } from '@panova/ui/components/ui/button'
import { cn } from '@panova/ui/lib/cn'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { createRoleRowActions } from '../table/actions'

// 角色列表：全宽表格，授权在抽屉中进行，编辑、启停和删除通过行操作完成
defineOptions({ name: 'RoleTable' })

const props = defineProps<Props>()

interface Props {
  /** 角色列表、编辑、启停、删除与授权入口 */
  ctx: UseRolePageReturn
}

const { t } = useI18n()

/** 操作入口按当前身份的权限码显示 */
const authStore = useAuthStore()

/** 角色列表与授权抽屉状态 */
const roleSelectList = computed(() => props.ctx.roleSelectList)

/** 角色列表的数据表格 */
const roleTable = computed(() => roleSelectList.value.table)

/** 角色列表分页请求中的加载状态 */
const loading = computed(() => roleTable.value.loading.value)

/** 搜索输入框与角色关键词双向同步 */
const keyword = computed({
  get: () => roleSelectList.value.keyword.value,
  set: (value: string | number) => {
    roleSelectList.value.keyword.value = String(value)
  },
})

/** 授权、编辑、启停与删除行操作 */
const rowActions = computed(() =>
  createRoleRowActions(t, {
    onGrant: row => props.ctx.handleOpenGrantSheet(row),
    onEdit: row => props.ctx.handleEdit(row),
    onStatusChange: (row, next) => props.ctx.status.handleOpenDialog(row, next),
    onDelete: row => props.ctx.remove.handleOpenDialog(row),
  }),
)

/** 提交名称或编码关键词并回到第一页 */
function handleSearch() {
  void roleSelectList.value.search()
}
</script>

<template>
  <DataTableRoot class="h-full flex-1">
    <template #toolbar>
      <DataTableToolbar
        v-model:search="keyword"
        :table="roleTable.table"
        :loading="loading"
        :search-placeholder="t('page.system.role.listSearchPlaceholder')"
        @search="handleSearch"
        @refresh="roleTable.refresh"
      >
        <template #actions>
          <Button
            v-if="authStore.hasPerm('sys:role:create')"
            size="sm"
            @click="ctx.form.handleOpenCreateSheet()"
          >
            <Plus class="size-4" aria-hidden="true" />
            {{ t('page.system.role.createTitle') }}
          </Button>
        </template>
      </DataTableToolbar>
    </template>

    <DataTableTable
      :table="roleTable.table"
      :loading="loading"
      @refresh="roleTable.refresh"
    >
      <template #cell-name="{ row }">
        <div class="row min-w-0 gap-tight">
          <span class="truncate font-medium" :title="row.name">{{ row.name }}</span>
          <span v-if="isEnabled(row.builtin)" :class="cn(BADGE_BASE_CLASS, TONE_CLASS.muted, 'shrink-0')">
            {{ t('fields.builtin') }}
          </span>
        </div>
      </template>

      <template #cell-actions="{ row }">
        <DataTableRowActions :row="row" :actions="rowActions" class="justify-center" />
      </template>

      <template #context-menu="{ row }">
        <DataTableRowContextMenu :row="row" :actions="rowActions" />
      </template>
    </DataTableTable>

    <template #pagination>
      <DataTablePagination :table="roleTable.table" :loading="loading" />
    </template>
  </DataTableRoot>
</template>
