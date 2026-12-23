<script setup lang="ts">
import type { DataTableCellInstance } from '@panova/framework/components/data-table'
import type { SysDeptTreeResult } from '@panova/framework/service/api'
import type { UseDeptPageReturn } from '../composables/useDeptPage'
import { ChevronRight, Plus } from '@lucide/vue'
import {
  DataTablePagination,
  DataTableRoot,
  DataTableRowActionPopover,
  DataTableRowActions,
  DataTableRowContextMenu,
  DataTableTable,
  DataTableToolbar,
} from '@panova/framework/components/data-table'
import { useAuthStore } from '@panova/framework/stores/auth'
import { Button } from '@panova/ui/components/ui/button'
import { cn } from '@panova/ui/lib/cn'
import { useI18n } from 'vue-i18n'

// 部门数据表格
defineOptions({ name: 'DeptTable' })

const props = defineProps<Props>()

interface Props {
  /** 部门表格、当前选择与行操作 */
  ctx: UseDeptPageReturn
}

const { t } = useI18n()

/** 操作入口按当前身份的权限码显示 */
const authStore = useAuthStore()

/** 部门工具栏搜索词 */
const { keyword } = props.ctx

/**
 * 根据部门树深度返回表格单元格的缩进样式
 * @param cell 要计算缩进的部门名称单元格
 */
function getDepthClass(cell: DataTableCellInstance<SysDeptTreeResult>): string {
  // 缩进最多使用第四层样式
  const depth = Math.min(cell.row.depth, 4)

  const depthClassMap: Record<number, string> = {
    0: 'pl-0',
    1: 'pl-5',
    2: 'pl-10',
    3: 'pl-14',
    4: 'pl-16',
  }

  return depthClassMap[depth] ?? 'pl-0'
}

/** 在当前选中的组织下创建部门 */
function handleCreateDept() {
  props.ctx.handleOpenCreateDeptSheet()
}

/**
 * 展开或收起部门表格中的子部门行
 *
 * @param cell 用户点击的部门名称单元格
 */
function handleToggleExpanded(cell: DataTableCellInstance<SysDeptTreeResult>) {
  cell.row.toggleExpanded()
}
</script>

<template>
  <section class="col h-full min-h-0">
    <DataTableRoot class="min-h-0 flex-1">
      <template #toolbar>
        <DataTableToolbar
          v-model:search="keyword"
          :table="props.ctx.table"
          :loading="props.ctx.loading.value"
          :search-placeholder="t('page.system.org.searchDeptPlaceholder')"
          show-toggle-all-expanded
          @refresh="props.ctx.refresh"
        >
          <template #actions>
            <Button v-if="authStore.hasPerm('sys:dept:create')" size="sm" :disabled="!props.ctx.selectedOrg.value" @click="handleCreateDept">
              <Plus class="size-4" />
              {{ t('page.system.org.createDept') }}
            </Button>
            <span v-if="props.ctx.selectedOrg.value" class="text-sm font-medium">
              {{ t('page.system.org.selectedOrgName', { name: props.ctx.selectedOrg.value.name }) }}
            </span>
          </template>
        </DataTableToolbar>
      </template>

      <DataTableTable
        :table="props.ctx.table"
        :loading="props.ctx.loading.value"
        @refresh="props.ctx.refresh"
      >
        <template #empty>
          <div class="state-empty-muted">
            <template v-if="!props.ctx.selectedOrg.value">
              {{ t('page.system.org.noRootSelected') }}
            </template>
            <template v-else-if="keyword.trim()">
              {{ t('common.noResults') }}
            </template>
            <template v-else>
              {{ t('page.system.org.deptEmpty') }}
            </template>
          </div>
        </template>

        <template #cell-name="{ row, cell }">
          <div :class="cn('row min-w-0 gap-tight', getDepthClass(cell))">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              class="tree-expand-trigger"
              :class="!cell.row.getCanExpand() && 'invisible'"
              :tabindex="cell.row.getCanExpand() ? undefined : -1"
              :aria-label="cell.row.getIsExpanded() ? t('dataTable.collapse') : t('dataTable.expand')"
              :aria-expanded="cell.row.getCanExpand() ? cell.row.getIsExpanded() : undefined"
              @click.stop="handleToggleExpanded(cell)"
            >
              <ChevronRight
                class="size-3.5 transition-transform"
                :class="cell.row.getIsExpanded() && 'rotate-90'"
              />
            </Button>
            <span class="min-w-0 truncate font-medium">{{ row.name }}</span>
          </div>
        </template>

        <template #cell-actions="{ row }">
          <DataTableRowActions
            :row="row"
            :actions="props.ctx.rowActions.value"
            class="justify-center"
          >
            <template #action-delete="action">
              <DataTableRowActionPopover :action="action" :ctx="props.ctx.remove.rowPopover(row)" />
            </template>
          </DataTableRowActions>
        </template>

        <template #context-menu="{ row }">
          <DataTableRowContextMenu :row="row" :actions="props.ctx.rowActions.value" />
        </template>
      </DataTableTable>

      <template #pagination>
        <DataTablePagination :table="props.ctx.table" :loading="props.ctx.loading.value" />
      </template>
    </DataTableRoot>
  </section>
</template>
