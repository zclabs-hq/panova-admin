<script setup lang="ts">
import type { LogDataChangeField } from '@panova/framework/service/api'
import { DataTablePagination, DataTableTable } from '@panova/framework/components/data-table'
import { InputGroupLabel, InputGroupTextInput } from '@panova/ui/components/ui-ext/input-group'
import { InputGroup } from '@panova/ui/components/ui/input-group'
import { useI18n } from 'vue-i18n'
import { useLogChangeCompare } from '../composables/useLogChangeCompare'

// 分页对比字段变更，支持搜索字段和展开完整内容
defineOptions({ name: 'LogChangeCompare' })

const props = withDefaults(defineProps<{
  /** 当前记录的字段变更列表 */
  changes?: LogDataChangeField[]
}>(), {
  /** 为没有变更字段的记录提供独立的空列表 */
  changes: () => [],
})

const { t } = useI18n()

/** 字段对比表的搜索、分页和展示状态 */
const ctx = useLogChangeCompare(() => props.changes)
</script>

<template>
  <div class="col min-w-0 gap-tight">
    <div class="row-between gap-tight">
      <InputGroup class="max-w-64">
        <InputGroupLabel>{{ t('page.log.changeField') }}</InputGroupLabel>
        <InputGroupTextInput :model-value="ctx.search.value" :placeholder="t('page.log.findChangeField')" @update:model-value="value => ctx.handleSearch(String(value ?? ''))" />
      </InputGroup>
      <span class="shrink-0 text-caption-muted">{{ t('page.log.changeFieldCount', { count: ctx.filteredRows.value.length }) }}</span>
    </div>
    <DataTableTable :table="ctx.table.table" size="sm" class="flex-none rounded-md border" :show-footer="false">
      <template #cell-field="{ row }">
        <span :title="`${row.label} (${row.field})`">{{ row.label }}</span>
      </template>
      <template #expanded-field="{ row }">
        <div class="col min-w-0 gap-tight p-tight">
          <p class="text-sm font-medium wrap-anywhere">
            {{ row.label }} <span class="font-mono text-caption-muted">({{ row.field }})</span>
          </p>
          <div class="grid min-w-0 grid-cols-2 gap-tight">
            <div class="min-w-0">
              <p class="text-caption-muted">
                {{ t('page.log.before') }}
              </p>
              <pre class="font-sans text-sm wrap-anywhere whitespace-pre-wrap">{{ row.before }}</pre>
            </div>
            <div class="min-w-0">
              <p class="text-caption-muted">
                {{ t('page.log.after') }}
              </p>
              <pre class="font-sans text-sm wrap-anywhere whitespace-pre-wrap">{{ row.after }}</pre>
            </div>
          </div>
        </div>
      </template>
    </DataTableTable>
    <DataTablePagination v-if="ctx.filteredRows.value.length > 10" :table="ctx.table.table" />
  </div>
</template>
