<script setup lang="ts">
import type { UseRecycleBinPageReturn } from '../composables/useRecycleBinPage'
import {
  DataTablePagination,
  DataTableRoot,
  DataTableRowActions,
  DataTableRowContextMenu,
  DataTableTable,
  DataTableToolbar,
  DataTableToolbarSelect,
} from '@panova/framework/components/data-table'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { toInputString } from '@panova/utils/value'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatRecycleBinTarget, toRecycleBinStatusSearchValue } from '../shared'

/** 回收站数据表格接收共享页面上下文 */
interface Props {
  /** 回收站表格、筛选项与行操作 */
  ctx: UseRecycleBinPageReturn
}

// 回收站表格：展示当前工作区已删除的记录、业务类型、状态，以及恢复与彻底删除操作
defineOptions({ name: 'RecycleBinTable' })

const props = defineProps<Props>()

const { t } = useI18n()

/** 当前回收站数据表格实例 */
const table = computed(() => props.ctx.table)

/** 表格加载状态 */
const loading = computed(() => table.value.loading.value)

/** 关键词搜索框双向绑定 */
const keyword = props.ctx.table.bindSearchField('keyword')
</script>

<template>
  <DataTableRoot class="h-full flex-1">
    <template #toolbar>
      <DataTableToolbar
        v-model:search="keyword"
        :table="table.table"
        :loading="loading"
        :search-placeholder="t('page.system.recycleBin.keywordPlaceholder')"
        @search="table.search"
        @refresh="table.refresh"
      >
        <template #actions>
          <DataTableToolbarSelect
            v-if="props.ctx.bizTypeOptions.value.length > 0"
            class="w-44"
            :label="t('page.system.recycleBin.bizType')"
            :model-value="table.searchParams.value.bizType"
            :options="props.ctx.bizTypeOptions.value"
            :parse="toInputString"
            @update:model-value="bizType => table.updateSearchParams({ bizType })"
          />
          <DataTableToolbarSelect
            class="w-44"
            :label="t('common.status')"
            :model-value="table.searchParams.value.status"
            :options="props.ctx.statusOptions.value"
            :parse="toRecycleBinStatusSearchValue"
            @update:model-value="status => table.updateSearchParams({ status })"
          />
        </template>
      </DataTableToolbar>
    </template>

    <DataTableTable
      :table="table.table"
      :loading="loading"
      @refresh="table.refresh"
    >
      <!-- 业务类型徽标，模块未装配时改为中性灰提示 -->
      <template #cell-bizType="{ row }">
        <span :class="[BADGE_BASE_CLASS, row.handlerAvailable ? TONE_CLASS.primary : TONE_CLASS.muted]">
          {{ row.bizTypeLabel || row.bizType }}
        </span>
      </template>

      <!-- 单据编号与标题组合展示 -->
      <template #cell-bizTarget="{ row }">
        <div class="col min-w-0 gap-0.5">
          <span class="truncate font-medium">
            {{ formatRecycleBinTarget(row) }}
          </span>
          <span v-if="!row.handlerAvailable" class="truncate text-caption-muted">
            {{ t('page.system.recycleBin.moduleUnavailable') }}
          </span>
        </div>
      </template>

      <!-- 状态徽标 -->
      <template #cell-status="{ row }">
        <span :class="[BADGE_BASE_CLASS, props.ctx.statusDict.colorClass(row.status)]">
          {{ props.ctx.statusDict.label(row.status) }}
        </span>
      </template>

      <!-- 行操作 -->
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
      <DataTablePagination :table="table.table" :loading="loading" />
    </template>
  </DataTableRoot>
</template>
