<script setup lang="ts">
import type { LocalDateRange } from '@panova/framework/lib/dayjs'
import type { UseMyTaskPageReturn } from '../composables/useMyTaskPage'
import {
  DataTablePagination,
  DataTableRoot,
  DataTableRowActions,
  DataTableRowContextMenu,
  DataTableTable,
  DataTableToolbar,
  DataTableToolbarSelect,
} from '@panova/framework/components/data-table'
import { FormDateRangePicker } from '@panova/framework/components/form'
import { hasTaskFailure, isTaskActive } from '@panova/framework/enums'
import { formatDisplayDateTime, formatShortDateTime } from '@panova/framework/lib/dayjs'
import { taskCategoryIcon, taskSubtitleOf, taskTitleOf } from '@panova/framework/stores/background-task'
import { ResponsiveTabs } from '@panova/ui/components/ui-ext/responsive-tabs'
import { cn } from '@panova/ui/lib/cn'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatTaskResultSummary, toTaskCategory, toTaskStatusSearchValue } from '../shared'

// 我的任务列表，支持按分类、状态和时间筛选
defineOptions({ name: 'MyTaskTable' })

const props = defineProps<{
  /** 页面状态与操作方法 */
  ctx: UseMyTaskPageReturn
}>()

const { t } = useI18n()

/** 服务端数据表格实例 */
const table = computed(() => props.ctx.table)

/** 表格是否正在加载 */
const loading = computed(() => table.value.loading.value)

/** 与搜索框双向绑定的关键词 */
const keyword = props.ctx.table.bindSearchField('keyword')

/**
 * 切换任务分类页签并刷新列表
 *
 * @param value 页签回调值
 */
function handleCategoryChange(value: string | number) {
  void table.value.updateSearchParams({
    category: toTaskCategory(value),
  })
}

/**
 * 更新时间范围并刷新列表
 *
 * @param value 选择器确认的起止日期
 */
function handleDateRangeChange(value?: Nullable<LocalDateRange>) {
  void table.value.updateSearchParams({ dateRange: value ?? null })
}
</script>

<template>
  <DataTableRoot class="h-full flex-1">
    <template #toolbar>
      <DataTableToolbar
        v-model:search="keyword"
        :table="table.table"
        :loading="loading"
        :search-placeholder="t('task.list.searchPlaceholder')"
        @search="table.search"
        @refresh="table.refresh"
      >
        <template #actions>
          <ResponsiveTabs
            :model-value="table.searchParams.value.category"
            :options="props.ctx.categoryOptions.value"
            :label="t('task.list.categoryLabel')"
            @update:model-value="handleCategoryChange"
          />
          <DataTableToolbarSelect
            class="w-40"
            :label="t('common.status')"
            :model-value="table.searchParams.value.status"
            :options="props.ctx.statusOptions.value"
            :parse="toTaskStatusSearchValue"
            @update:model-value="status => table.updateSearchParams({ status })"
          />
          <FormDateRangePicker
            class="w-64 max-w-full shrink-0"
            :model-value="table.searchParams.value.dateRange"
            value-kind="DATE"
            clearable
            :placeholder="t('task.list.timeRangePlaceholder')"
            @update:model-value="handleDateRangeChange"
          />
        </template>
      </DataTableToolbar>
    </template>

    <DataTableTable
      :table="table.table"
      :loading="loading"
      :empty-text="t('task.list.empty')"
      @refresh="table.refresh"
      @row-dblclick="row => props.ctx.openTaskSheet(row.original)"
    >
      <template #cell-task="{ row }">
        <div class="row min-w-0 gap-tight py-0.5">
          <span
            :class="cn(
              'row-center size-control-tight shrink-0 rounded-md',
              isTaskActive(row.status)
                ? TONE_CLASS.primary
                : hasTaskFailure(row)
                  ? TONE_CLASS.destructive
                  : TONE_CLASS.muted,
            )"
          >
            <component :is="taskCategoryIcon(row)" class="size-4" aria-hidden="true" />
          </span>
          <div class="col min-w-0 flex-1">
            <span class="truncate font-medium" :title="taskTitleOf(row)">
              {{ taskTitleOf(row) }}
            </span>
            <span
              v-if="taskSubtitleOf(row, t)"
              class="truncate text-caption-muted"
              :title="taskSubtitleOf(row, t)"
            >
              {{ taskSubtitleOf(row, t) }}
            </span>
          </div>
        </div>
      </template>

      <template #cell-status="{ row }">
        <span :class="[BADGE_BASE_CLASS, props.ctx.statusDict.colorClass(row.status)]">
          {{ props.ctx.statusDict.label(row.status) }}
        </span>
      </template>

      <template #cell-result="{ row }">
        <span
          :class="cn('block truncate text-xs', props.ctx.statusDict.textClass(row.status))"
          :title="formatTaskResultSummary(row, props.ctx.statusDict.label(row.status), t)"
        >
          {{ formatTaskResultSummary(row, props.ctx.statusDict.label(row.status), t) }}
        </span>
      </template>

      <template #cell-createdAt="{ row }">
        <span :title="formatDisplayDateTime(row.createdAt)">
          {{ formatShortDateTime(row.createdAt) }}
        </span>
      </template>

      <template #cell-actions="{ row }">
        <DataTableRowActions
          :row="row"
          :actions="props.ctx.rowActions.value"
          class="justify-center"
        />
      </template>

      <template #context-menu="{ row }">
        <DataTableRowContextMenu :row="row" :actions="props.ctx.rowActions.value" />
      </template>
    </DataTableTable>

    <template #pagination>
      <DataTablePagination
        :table="table.table"
        :loading="loading"
      />
    </template>
  </DataTableRoot>
</template>
