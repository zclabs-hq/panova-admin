<script setup lang="ts">
import type { UseJobPageReturn } from '../composables/useJobPage'
import { Plus } from '@lucide/vue'
import { DataTablePagination, DataTableRoot, DataTableRowActionPopover, DataTableRowActions, DataTableRowContextMenu, DataTableTable, DataTableToolbar } from '@panova/framework/components/data-table'
import { useAuthStore } from '@panova/framework/stores/auth'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { Button } from '@panova/ui/components/ui/button'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import JobSearch from './JobSearch.vue'

// 任务表格和工具栏
defineOptions({ name: 'JobTable' })

const props = defineProps<{
  /** 任务查询、授权范围和操作回调 */
  ctx: UseJobPageReturn
}>()

const { t } = useI18n()

/** 操作入口按当前身份的权限码显示 */
const authStore = useAuthStore()

/** 表格与分组加载共同控制首次反馈 */
const loading = computed(() => props.ctx.groupLoading.value || props.ctx.table.loading.value)
</script>

<template>
  <DataTableRoot class="min-w-0 flex-1">
    <template #filter>
      <JobSearch :ctx="ctx" />
      <div v-if="ctx.groupFailed.value" class="row flex-wrap gap-base text-sm text-destructive" role="alert">
        {{ t('page.job.groupLoadFailed') }}
        <LoadingButton variant="outline" size="sm" :loading="ctx.groupLoading.value" @click="ctx.loadGroups">
          {{ t('common.retry') }}
        </LoadingButton>
      </div>
    </template>
    <template #toolbar>
      <DataTableToolbar :table="ctx.table.table" :loading="loading" @refresh="ctx.table.refresh">
        <template #actions>
          <Button
            v-if="authStore.hasPerm('job:task:create')"
            size="sm"
            :disabled="ctx.groups.value.length === 0 || ctx.busy.value"
            @click="ctx.editor.handleOpenCreateSheet"
          >
            <Plus class="size-4" aria-hidden="true" />
            {{ t('page.job.create') }}
          </Button>
        </template>
      </DataTableToolbar>
    </template>
    <DataTableTable
      :table="ctx.table.table"
      :loading="loading"
      :empty-text="ctx.groups.value.length === 0 ? t('page.job.groupEmpty') : ''"
      @refresh="ctx.table.refresh"
    >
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
    <template #pagination>
      <DataTablePagination :table="ctx.table.table" :loading="loading" />
    </template>
  </DataTableRoot>
</template>
