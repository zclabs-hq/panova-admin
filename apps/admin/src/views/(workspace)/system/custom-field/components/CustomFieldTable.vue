<script setup lang="ts">
import type { UseCustomFieldPageReturn } from '../composables/useCustomFieldPage'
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
import { toEnumSearchValue, toStatusSearchValue } from '@panova/framework/lib/form'
import { useAuthStore } from '@panova/framework/stores/auth'
import { Button } from '@panova/ui/components/ui/button'
import { toInputString } from '@panova/utils/value'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { isCustomFieldType } from '../shared'

interface Props {
  /** 自定义字段表格、筛选项与行操作上下文 */
  ctx: UseCustomFieldPageReturn
}

// 自定义字段列表表格与工具栏筛选
defineOptions({ name: 'CustomFieldTable' })

const props = defineProps<Props>()

const { t } = useI18n()

/** 操作按钮按权限码显隐 */
const authStore = useAuthStore()

/** 自定义字段数据表格状态 */
const table = computed(() => props.ctx.page.table)

/** 分页请求加载态 */
const loading = computed(() => table.value.loading.value)

/** 工具栏关键词绑定字段名称搜索 */
const keyword = props.ctx.page.table.bindSearchField('label')

/**
 * 收窄字段类型筛选值
 *
 * @param value 下拉回传值
 * @returns 字段类型枚举或空字符串
 */
function parseFieldType(value: unknown) {
  return toEnumSearchValue(value, isCustomFieldType)
}

/** 打开自定义字段新增表单 */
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
        :search-placeholder="t('fields.inputPlaceholder', { label: t('page.system.customField.label') })"
        @search="table.search"
        @refresh="table.refresh"
      >
        <template #actions>
          <Button v-if="authStore.hasPerm('sys:custom-field:create')" variant="default" size="sm" @click="handleOpenCreateSheet">
            <Plus class="size-4" aria-hidden="true" />
            {{ t('common.create') }}
          </Button>
          <DataTableToolbarSelect
            class="w-44"
            :label="t('page.system.customField.entity')"
            :model-value="table.searchParams.value.entityCode"
            :options="props.ctx.entityOptions.value"
            :parse="toInputString"
            @update:model-value="(entityCode) => table.updateSearchParams({ entityCode })"
          />
          <DataTableToolbarSelect
            class="w-36"
            :label="t('page.system.customField.fieldType')"
            :model-value="table.searchParams.value.fieldType"
            :options="props.ctx.fieldTypeDict.options.value"
            :parse="parseFieldType"
            @update:model-value="(fieldType) => table.updateSearchParams({ fieldType })"
          />
          <DataTableToolbarSelect
            class="w-36"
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
          :actions="props.ctx.rowActions.value"
          class="justify-center"
        >
          <template #action-delete="action">
            <DataTableRowActionPopover :action="action" :ctx="props.ctx.page.remove.rowPopover(row)" />
          </template>
        </DataTableRowActions>
      </template>

      <template #context-menu="{ row }">
        <DataTableRowContextMenu :row="row" :actions="props.ctx.rowActions.value" />
      </template>
    </DataTableTable>

    <DataTableBulkActions :table="table.table">
      <DataTableBulkActionPopover
        v-if="authStore.hasPerm('sys:custom-field:delete')"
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
