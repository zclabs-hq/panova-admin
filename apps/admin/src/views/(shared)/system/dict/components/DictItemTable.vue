<script setup lang="ts">
import type { UseDictPageReturn } from '../composables/useDictPage'
import { Plus, Trash } from '@lucide/vue'
import {
  DataTableBulkActionPopover,
  DataTableBulkActions,
  DataTablePagination,
  DataTableRoot,
  DataTableRowActionPopover,
  DataTableRowActions,
  DataTableRowContextMenu,
  DataTableTable,
  DataTableToolbar,
} from '@panova/framework/components/data-table'
import { isEnabled } from '@panova/framework/enums'
import { useAuthStore } from '@panova/framework/stores/auth'
import { Button } from '@panova/ui/components/ui/button'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { createDictItemRowActions } from '../table/actions'

// 展开行内的字典项表格：展示列由 table/columns.ts 的 cell 渲染，这里只保留交互插槽
defineOptions({ name: 'DictItemTable' })

const props = defineProps<Props>()

interface Props {
  /** 字典类型选择、字典项表格及操作流程 */
  ctx: UseDictPageReturn
}

const { t } = useI18n()

/** 操作入口按当前身份的权限码显示 */
const authStore = useAuthStore()

/** 字典项查询和编辑流程 */
const items = computed(() => props.ctx.items)

/** 当前字典项的数据表格 */
const itemTable = computed(() => items.value.table)

/** 当前展开的字典 */
const selectedDict = computed(() => props.ctx.dictTypeList.selectedDict.value)

/** 字典项分页请求中的加载状态 */
const loading = computed(() => itemTable.value.loading.value)

/** 按内置字典权限生成的行操作 */
const rowActions = computed(() =>
  createDictItemRowActions(t, {
    canManageBuiltin: props.ctx.canManageBuiltin.value,
    onEdit: row => items.value.handleEdit(row),
    onDelete: row => items.value.remove.handleOpenDialog(row),
  }),
)

/** 当前字典是否允许新增字典项，平台字典在租户工作区只读 */
const canManageItems = computed(() => {
  const dict = selectedDict.value

  if (dict == null) {
    return false
  }
  if (authStore.isTenantWorkspace && dict.tenantId == null) {
    return false
  }
  return !isEnabled(dict.builtin) || props.ctx.canManageBuiltin.value
})

/** 为当前选中的字典类型新增字典项 */
function handleCreateDictEntry() {
  items.value.handleOpenCreateSheet()
}
</script>

<template>
  <!-- 字典项表格：嵌在字典目录的展开行内，高度随内容，含工具栏和分页 -->
  <DataTableRoot>
    <template #toolbar>
      <DataTableToolbar
        :table="itemTable.table"
        :loading="loading"
        show-global-filter
        :on-refresh="selectedDict != null ? itemTable.refresh : undefined"
      >
        <template #actions>
          <Button
            v-if="canManageItems && authStore.hasPerm('sys:dict:item:create')"
            size="sm"
            @click="handleCreateDictEntry"
          >
            <Plus class="size-4" aria-hidden="true" />
            {{ t('common.create') }}
          </Button>
        </template>
      </DataTableToolbar>
    </template>

    <DataTableTable
      :table="itemTable.table"
      :loading="loading"
      @refresh="itemTable.refresh"
    >
      <template #cell-actions="{ row }">
        <DataTableRowActions
          :row="row"
          :actions="rowActions"
          class="justify-center"
        >
          <template #action-delete="action">
            <DataTableRowActionPopover :action="action" :ctx="items.remove.rowPopover(row)" />
          </template>
        </DataTableRowActions>
      </template>

      <template #context-menu="{ row }">
        <DataTableRowContextMenu :row="row" :actions="rowActions" />
      </template>
    </DataTableTable>

    <!-- 勾选字典项后浮出的批量操作条：批量删除 -->
    <DataTableBulkActions :table="itemTable.table">
      <DataTableBulkActionPopover
        v-if="canManageItems && authStore.hasPerm('sys:dict:item:delete')"
        :ctx="items.remove.selectedPopover"
        :label="t('common.delete')"
        :icon="Trash"
        destructive
      />
    </DataTableBulkActions>

    <template #pagination>
      <DataTablePagination :table="itemTable.table" :loading="loading" />
    </template>
  </DataTableRoot>
</template>
