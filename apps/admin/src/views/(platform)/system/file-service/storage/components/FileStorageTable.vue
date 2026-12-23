<script setup lang="ts">
import type { UseFileStoragePageReturn } from '../composables/useFileStoragePage'
import { Plus } from '@lucide/vue'
import {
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
import { toInputString } from '@panova/utils/value'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 存储配置表格：展示列在 table/columns.ts 渲染，这里只保留交互插槽
defineOptions({ name: 'FileStorageTable' })

const props = defineProps<Props>()

interface Props {
  /** 存储配置页面状态 */
  ctx: UseFileStoragePageReturn
}

const { t } = useI18n()

/** 操作入口按当前身份的权限码显示 */
const authStore = useAuthStore()

/** 存储配置数据表格 */
const table = computed(() => props.ctx.page.table)

/** 分页请求中的加载状态 */
const loading = computed(() => table.value.loading.value)

/** 关键词搜索框绑定的查询草稿 */
const keyword = props.ctx.page.table.bindSearchField('keyword')

/** 打开新增表单 */
function handleOpenCreateSheet() {
  props.ctx.page.form.handleOpenCreateSheet()
}
</script>

<template>
  <DataTableRoot class="h-full flex-1">
    <template #toolbar>
      <DataTableToolbar
        v-model:search="keyword"
        :table="table.table"
        :loading="loading"
        :search-placeholder="t('fileStorage.searchPlaceholder')"
        @search="table.search"
        @refresh="table.refresh"
      >
        <template #actions>
          <Button
            v-if="authStore.hasPerm('sys:file-storage:create')"
            variant="default"
            size="sm"
            :disabled="props.ctx.drivers.value.length === 0"
            @click="handleOpenCreateSheet"
          >
            <Plus class="size-4" />
            {{ t('common.create') }}
          </Button>
          <DataTableToolbarSelect
            :label="t('fileStorage.provider')"
            :model-value="table.searchParams.value.provider"
            :options="props.ctx.providerOptions.value"
            :parse="toInputString"
            @update:model-value="(provider) => table.updateSearchParams({ provider })"
          />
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

    <DataTableTable :table="table.table" :loading="loading" @refresh="table.refresh">
      <template #cell-actions="{ row }">
        <DataTableRowActions :row="row" :actions="props.ctx.rowActions" class="justify-center">
          <template #action-delete="action">
            <DataTableRowActionPopover :action="action" :ctx="props.ctx.page.remove.rowPopover(row)" />
          </template>
        </DataTableRowActions>
      </template>

      <template #context-menu="{ row }">
        <DataTableRowContextMenu :row="row" :actions="props.ctx.rowActions" />
      </template>
    </DataTableTable>

    <template #pagination>
      <DataTablePagination :table="table.table" :loading="loading" />
    </template>
  </DataTableRoot>
</template>
