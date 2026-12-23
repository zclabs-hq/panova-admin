<script setup lang="ts">
import type { UsePositionPageReturn } from '../composables/usePositionPage'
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
  DataTableToolbarSelect,
} from '@panova/framework/components/data-table'
import { toStatusSearchValue } from '@panova/framework/lib/form'
import { useAuthStore } from '@panova/framework/stores/auth'
import { Button } from '@panova/ui/components/ui/button'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 岗位数据表格：展示列由 table/columns.ts 的 cell 渲染，这里只保留交互插槽
defineOptions({ name: 'PositionTable' })

const props = defineProps<Props>()

interface Props {
  /** 岗位表格、选择状态与行操作 */
  ctx: UsePositionPageReturn
}

const { t } = useI18n()

/** 操作入口按当前身份的权限码显示 */
const authStore = useAuthStore()

/** 当前岗位的数据表格 */
const table = computed(() => props.ctx.page.table)

/** 分页请求中的加载状态 */
const loading = computed(() => table.value.loading.value)

/** 关键词搜索框绑定的查询草稿 */
const keyword = props.ctx.page.table.bindSearchField('name')

/** 打开岗位新增表单 */
function handleOpenCreateSheet() {
  props.ctx.page.form.handleOpenCreateSheet()
}
</script>

<template>
  <DataTableRoot
    class="h-full flex-1"
  >
    <template #toolbar>
      <DataTableToolbar
        v-model:search="keyword"
        :table="table.table"
        :loading="loading"
        :search-placeholder="t('fields.inputPlaceholder', { label: t('fields.name') })"
        @search="table.search"
        @refresh="table.refresh"
      >
        <template #actions>
          <Button v-if="authStore.hasPerm('sys:position:create')" variant="default" size="sm" @click="handleOpenCreateSheet">
            <Plus class="size-4" />
            {{ t('common.create') }}
          </Button>
          <DataTableToolbarSelect
            class="w-40"
            :label="t('common.status')"
            :model-value="table.searchParams.value.status"
            :options="props.ctx.statusDict.options.value"
            :parse="toStatusSearchValue"
            @update:model-value="(status) => table.updateSearchParams({ status })"
          />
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
          :actions="ctx.rowActions"
          class="justify-center"
        >
          <template #action-delete="action">
            <DataTableRowActionPopover :action="action" :ctx="props.ctx.page.remove.rowPopover(row)" />
          </template>
        </DataTableRowActions>
      </template>

      <template #context-menu="{ row }">
        <DataTableRowContextMenu :row="row" :actions="ctx.rowActions" />
      </template>
    </DataTableTable>

    <DataTableBulkActions :table="table.table">
      <DataTableBulkActionPopover
        v-if="authStore.hasPerm('sys:position:delete')"
        :ctx="props.ctx.page.remove.selectedPopover"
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
