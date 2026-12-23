<script setup lang="ts">
import type { SysDictResult } from '@panova/framework/service/api'
import type { UseDictPageReturn } from '../composables/useDictPage'
import { ChevronDown, ChevronRight, Plus } from '@lucide/vue'
import {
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
import { CopyButton } from '@panova/ui/components/ui-ext/copy-button'
import { Button } from '@panova/ui/components/ui/button'
import { cn } from '@panova/ui/lib/cn'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { createDictRowActions } from '../table/actions'
import DictItemTable from './DictItemTable.vue'

// 字典目录：一行一个字典，点击行展开后在行内维护字典项
defineOptions({ name: 'DictTable' })

const props = defineProps<Props>()

interface Props {
  /** 字典目录、展开状态、字典项表格及操作流程 */
  ctx: UseDictPageReturn
}

const { t } = useI18n()

/** 操作入口按当前身份的权限码显示 */
const authStore = useAuthStore()

/** 字典目录的列表和展开状态 */
const dictTypeList = computed(() => props.ctx.dictTypeList)

/** 字典目录的数据表格 */
const dictTable = computed(() => dictTypeList.value.table)

/** 字典目录分页请求中的加载状态 */
const loading = computed(() => dictTable.value.loading.value)

/** 搜索输入框与字典名称关键词双向同步 */
const keyword = computed({
  get: () => dictTypeList.value.keyword.value,
  set: (value: string | number) => {
    dictTypeList.value.keyword.value = String(value)
  },
})

/** 按内置字典权限生成的行操作 */
const rowActions = computed(() =>
  createDictRowActions(t, {
    canManageBuiltin: props.ctx.canManageBuiltin.value,
    onCreateEntry: row => props.ctx.items.handleOpenCreateSheetFor(row),
    onEdit: row => props.ctx.dict.handleEdit(row),
    onDelete: row => props.ctx.dict.remove.handleOpenDialog(row),
  }),
)

/**
 * 判断字典行是否已展开
 * @param row 当前字典
 */
function isExpanded(row: SysDictResult) {
  return dictTypeList.value.selectedDict.value?.id === row.id
}

/**
 * 点击行展开或收起该字典的字典项
 * @param row 用户点击的字典
 */
function handleToggle(row: SysDictResult) {
  dictTypeList.value.toggleDict(row)
}

/** 提交名称关键词并回到第一页 */
function handleSearch() {
  void dictTypeList.value.search()
}
</script>

<template>
  <DataTableRoot class="h-full flex-1">
    <template #toolbar>
      <DataTableToolbar
        v-model:search="keyword"
        :table="dictTable.table"
        :loading="loading"
        :search-placeholder="t('page.system.dict.searchPlaceholder')"
        @search="handleSearch"
        @refresh="dictTable.refresh"
      >
        <template #actions>
          <Button
            v-if="authStore.hasPerm('sys:dict:create')"
            size="sm"
            @click="ctx.dict.form.handleOpenCreateSheet()"
          >
            <Plus class="size-4" aria-hidden="true" />
            {{ t('page.system.dict.createDict') }}
          </Button>
        </template>
      </DataTableToolbar>
    </template>

    <DataTableTable
      :table="dictTable.table"
      :loading="loading"
      @refresh="dictTable.refresh"
      @row-click="(row) => handleToggle(row.original)"
    >
      <template #cell-name="{ row }">
        <div class="row w-full min-w-0 gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            class="tree-expand-trigger"
            :aria-label="t(isExpanded(row) ? 'dataTable.collapse' : 'dataTable.expand')"
            :aria-expanded="isExpanded(row)"
            @click.stop="handleToggle(row)"
          >
            <ChevronDown v-if="isExpanded(row)" class="size-3.5" aria-hidden="true" />
            <ChevronRight v-else class="size-3.5" aria-hidden="true" />
          </Button>
          <span class="truncate font-medium" :title="row.name">{{ row.name }}</span>
          <span v-if="isEnabled(row.builtin)" :class="cn(BADGE_BASE_CLASS, TONE_CLASS.muted, 'shrink-0')">
            {{ t('fields.builtin') }}
          </span>
        </div>
      </template>

      <template #cell-code="{ row }">
        <div class="row min-w-0 gap-1">
          <span class="truncate font-mono text-description-muted">{{ row.code }}</span>
          <!-- 复制不触发整行展开 -->
          <span class="row-inline shrink-0" @click.stop>
            <CopyButton
              :text="row.code"
              :label="t('page.system.dict.copyCode')"
              icon-only
              size="icon"
              class="table-icon-action"
            />
          </span>
        </div>
      </template>

      <template #cell-actions="{ row }">
        <DataTableRowActions :row="row" :actions="rowActions" class="justify-center">
          <template #action-delete="action">
            <DataTableRowActionPopover :action="action" :ctx="props.ctx.dict.remove.rowPopover(row)" />
          </template>
        </DataTableRowActions>
      </template>

      <template #context-menu="{ row }">
        <DataTableRowContextMenu :row="row" :actions="rowActions" />
      </template>

      <!-- 展开行只挂当前字典的字典项表格，同一时间只展开一个字典 -->
      <template #expanded-row>
        <div class="expanded-table-panel">
          <DictItemTable :ctx="ctx" />
        </div>
      </template>
    </DataTableTable>

    <template #pagination>
      <DataTablePagination :table="dictTable.table" :loading="loading" />
    </template>
  </DataTableRoot>
</template>
