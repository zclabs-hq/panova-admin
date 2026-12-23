<script setup lang="ts">
import type { FilePageState } from '../composables/useFilePage'
import { Grid2x2, List, Trash } from '@lucide/vue'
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
import { useAuthStore } from '@panova/framework/stores/auth'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { InputGroupLabel, InputGroupSelect } from '@panova/ui/components/ui-ext/input-group'
import { Checkbox } from '@panova/ui/components/ui/checkbox'
import { InputGroup } from '@panova/ui/components/ui/input-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@panova/ui/components/ui/tooltip'
import { formatFileSize } from '@panova/utils/file'
import { useI18n } from 'vue-i18n'
import FileThumbnail from './FileThumbnail.vue'

// 文件列表，支持表格与缩略图两种视图
defineOptions({ name: 'FileBrowser' })

const props = defineProps<{
  /** 文件管理页的状态和操作 */
  ctx: FilePageState
}>()

const { t } = useI18n()

/** 操作入口按当前身份的权限码显示 */
const authStore = useAuthStore()

/** 页面状态，组件内不会替换 */
const ctx = props.ctx

/** 列表和缩略图视图共用的表格 */
const table = props.ctx.table

/** 关键词搜索框绑定的查询草稿 */
const keyword = table.bindSearchField('keyword')
</script>

<template>
  <DataTableRoot class="h-full min-w-0 flex-1">
    <template #toolbar>
      <DataTableToolbar
        v-model:search="keyword"
        :table="table.table"
        :loading="table.loading.value"
        :search-placeholder="t('file.search')"
        :show-column-toggle="ctx.view.value === 'list'"
        @search="table.search"
        @refresh="ctx.refresh"
      >
        <template #actions>
          <InputGroup class="w-56 max-w-full">
            <InputGroupLabel>{{ t('file.source') }}</InputGroupLabel>
            <InputGroupSelect
              :model-value="table.searchParams.value.businessSource"
              :options="ctx.sourceOptions.value"
              :aria-label="t('file.source')"
              :placeholder="t('fields.selectPlaceholder', { label: t('file.source') })"
              @update:model-value="value => table.updateSearchParams({ businessSource: String(value ?? '') })"
            />
          </InputGroup>
        </template>
        <template #tools>
          <div class="row gap-1" role="group" :aria-label="t('file.view')">
            <Tooltip>
              <TooltipTrigger as-child>
                <ActionIconButton
                  :label="t('file.list')" :tooltip="false" :aria-pressed="ctx.view.value === 'list'" :tight="false"
                  variant="ghost"
                  class="table-action-state"
                  @click="ctx.view.value = 'list'"
                >
                  <List class="size-4" aria-hidden="true" />
                </ActionIconButton>
              </TooltipTrigger>
              <TooltipContent>{{ t('file.list') }}</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger as-child>
                <ActionIconButton
                  :label="t('file.grid')" :tooltip="false" :aria-pressed="ctx.view.value === 'grid'" :tight="false"
                  variant="ghost"
                  class="table-action-state"
                  @click="ctx.view.value = 'grid'"
                >
                  <Grid2x2 class="size-4" aria-hidden="true" />
                </ActionIconButton>
              </TooltipTrigger>
              <TooltipContent>{{ t('file.grid') }}</TooltipContent>
            </Tooltip>
          </div>
        </template>
      </DataTableToolbar>
    </template>
    <DataTableTable v-if="ctx.view.value === 'list'" :table="table.table" :loading="table.loading.value" fill-column="originalName" @refresh="ctx.refresh">
      <template #cell-actions="{ row }">
        <DataTableRowActions :row="row" :actions="ctx.rowActions.value" class="justify-center">
          <template #action-delete="action">
            <DataTableRowActionPopover :action="action" :ctx="ctx.remove.rowPopover(row)" />
          </template>
        </DataTableRowActions>
      </template>

      <template #context-menu="{ row }">
        <DataTableRowContextMenu :row="row" :actions="ctx.rowActions.value" />
      </template>
    </DataTableTable>
    <div
      v-else class="relative min-h-0 w-full overflow-auto p-base" :aria-busy="table.loading.value"
      :inert="table.loading.value"
    >
      <p v-if="table.data.value.length === 0" class="state-empty-muted" role="status">
        {{ table.loading.value ? t('file.loading') : t('file.empty') }}
      </p>
      <div class="grid gap-tight sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        <article
          v-for="row in table.table.getRowModel().rows" :key="row.id"
          class="col min-w-0 gap-tight rounded-md surface-raised p-tight"
        >
          <FileThumbnail :file="row.original" :thumbnails="ctx.thumbnails" />
          <div class="row gap-tight">
            <Checkbox
              :model-value="row.getIsSelected()"
              :aria-label="t('file.select', { name: row.original.originalName })"
              @update:model-value="row.toggleSelected(Boolean($event))"
            />
            <span class="truncate text-sm font-medium" :title="row.original.originalName">{{ row.original.originalName }}</span>
          </div>
          <p class="row min-w-0 gap-tight text-caption-muted">
            <span class="shrink-0">{{ ctx.sourceLabel(row.original) }}</span>
            <span v-if="row.original.businessNo" class="truncate" :title="row.original.businessNo">{{ row.original.businessNo }}</span>
          </p>
          <div class="row-between gap-tight">
            <span class="text-caption-muted">{{ formatFileSize(row.original.sizeBytes) }}</span>
            <DataTableRowActions :row="row.original" :actions="ctx.rowActions.value">
              <template #action-delete="action">
                <DataTableRowActionPopover :action="action" :ctx="ctx.remove.rowPopover(row.original)" />
              </template>
            </DataTableRowActions>
          </div>
        </article>
      </div>
    </div>
    <DataTableBulkActions :table="table.table">
      <DataTableBulkActionPopover
        v-if="authStore.hasPerm('sys:file:delete')"
        :ctx="ctx.remove.selectedPopover"
        :label="t('common.delete')"
        :icon="Trash"
        destructive
      />
    </DataTableBulkActions>
    <template #pagination>
      <DataTablePagination :table="table.table" :loading="table.loading.value" />
    </template>
  </DataTableRoot>
</template>
