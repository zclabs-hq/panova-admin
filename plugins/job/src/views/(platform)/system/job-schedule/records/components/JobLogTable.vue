<script setup lang="ts">
import type { UseJobLogPageReturn } from '../composables/useJobLogPage'
import { DataTablePagination, DataTableRoot, DataTableRowActions, DataTableRowContextMenu, DataTableTable, DataTableToolbar } from '@panova/framework/components/data-table'
import { useAuthStore } from '@panova/framework/stores/auth'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { Button } from '@panova/ui/components/ui/button'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import JobLogSearch from './JobLogSearch.vue'

// 执行记录筛选与表格
defineOptions({ name: 'JobLogTable' })

const props = defineProps<{
  /** 分页、行操作和弹层控制 */
  ctx: UseJobLogPageReturn
}>()

const { t } = useI18n()

/** 操作入口按当前身份的权限码显示 */
const authStore = useAuthStore()

/** 授权范围读取与列表请求共同控制加载反馈 */
const loading = computed(() => props.ctx.scope.loading.value || props.ctx.table.loading.value)

/** 无权访问、读取失败和空授权不能显示成没有执行记录 */
const emptyText = computed(() => {
  if (props.ctx.scope.failed.value)
    return t(props.ctx.scope.denied.value ? 'page.job.logScopeDenied' : 'page.job.logScopeLoadFailed')
  return props.ctx.scope.ready.value && !props.ctx.scope.canQuery.value
    ? t('page.job.logScopeEmpty')
    : ''
})
</script>

<template>
  <DataTableRoot class="h-full flex-1">
    <template #filter>
      <JobLogSearch :ctx="props.ctx" />
    </template>
    <template #toolbar>
      <DataTableToolbar :table="props.ctx.table.table" :loading="loading" @refresh="props.ctx.refresh">
        <template #actions>
          <Button
            v-if="authStore.hasPerm('job:log:clear')"
            variant="outline"
            size="sm"
            :disabled="props.ctx.scope.loading.value || props.ctx.groups.value.length === 0"
            @click="props.ctx.handleOpenClearSheet"
          >
            {{ t('page.job.clear') }}
          </Button>
        </template>
      </DataTableToolbar>
    </template>
    <DataTableTable
      :table="props.ctx.table.table"
      :loading="loading"
      :empty-text="emptyText"
      fill-column="executorAddress"
      @refresh="props.ctx.refresh"
    >
      <template #empty>
        <div v-if="props.ctx.scope.failed.value" class="row-center flex-wrap gap-base text-sm text-destructive" role="alert">
          {{ emptyText }}
          <LoadingButton variant="outline" size="sm" :loading="props.ctx.scope.loading.value" @click="props.ctx.loadScope">
            {{ t('common.retry') }}
          </LoadingButton>
        </div>
        <span v-else role="status">{{ emptyText || t('common.empty') }}</span>
      </template>
      <template #cell-actions="{ row }">
        <DataTableRowActions :row="row" :actions="props.ctx.rowActions.value" class="justify-center" />
      </template>

      <template #context-menu="{ row }">
        <DataTableRowContextMenu :row="row" :actions="props.ctx.rowActions.value" />
      </template>
    </DataTableTable>
    <template #pagination>
      <DataTablePagination :table="props.ctx.table.table" :loading="loading" />
    </template>
  </DataTableRoot>
</template>
