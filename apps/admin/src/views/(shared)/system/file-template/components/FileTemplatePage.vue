<script setup lang="ts">
import type { ConfirmPopoverContext } from '@panova/framework/components/form'
import type { UseFileTemplatePageReturn } from '../composables/useFileTemplatePage'
import type { FileTemplateGroup, TemplateTypeFilter } from '../shared'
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
import { ConfirmDialog } from '@panova/framework/components/form'
import { PageMain } from '@panova/framework/components/page'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, FILE_TEMPLATE_TYPE } from '@panova/framework/enums'
import { renderDictBadge } from '@panova/framework/lib/dict'
import { useAuthStore } from '@panova/framework/stores/auth'
import { HoverDropdownMenu } from '@panova/ui/components/ui-ext/hover-dropdown-menu'
import { ResponsiveTabs } from '@panova/ui/components/ui-ext/responsive-tabs'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { Button } from '@panova/ui/components/ui/button'
import { DropdownMenuItem } from '@panova/ui/components/ui/dropdown-menu'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { preferredGroupRecord } from '../shared'
import { importRecord } from '../table/actions'
import FileTemplateOperateSheet from './FileTemplateOperateSheet.vue'
import FileTemplateRecordList from './FileTemplateRecordList.vue'

// 平台和租户共用的文件模板页，按业务分组，可展开查看各语言和格式的模板
defineOptions({ name: 'FileTemplatePage' })

const props = defineProps<Props>()

interface Props {
  /** 页面状态 */
  ctx: UseFileTemplatePageReturn
  /** 明细表的列布局标识 */
  recordTableKey: string
}

const { t, locale } = useI18n()

/** 操作入口按当前身份的权限码显示 */
const authStore = useAuthStore()

/** 启停状态字典 */
const statusDict = useDict(DICT_TYPE.COMMON_STATUS)

/** 工具栏搜索词 */
const { keyword } = props.ctx

/** “全部”和三类模板页签，分别显示模板组数 */
const typeOptions = computed<{ value: TemplateTypeFilter, label: string, count: number }[]>(() => [
  {
    value: '',
    label: t('common.all'),
    count: props.ctx.typeCounts.value.total,
  },
  {
    value: FILE_TEMPLATE_TYPE.IMPORT,
    label: t('page.system.fileTemplate.shortType.IMPORT'),
    count: props.ctx.typeCounts.value.importCount,
  },
  {
    value: FILE_TEMPLATE_TYPE.DOCUMENT,
    label: t('page.system.fileTemplate.shortType.DOCUMENT'),
    count: props.ctx.typeCounts.value.documentCount,
  },
  {
    value: FILE_TEMPLATE_TYPE.DATASET,
    label: t('page.system.fileTemplate.shortType.DATASET'),
    count: props.ctx.typeCounts.value.datasetCount,
  },
])

/**
 * 主行优先显示当前界面语言的模板名称，其次取简体中文，最后取组内第一条
 *
 * @param group 模板组
 * @returns 展示名称
 */
function mainDisplayName(group: FileTemplateGroup): string {
  return preferredGroupRecord(group, locale.value)?.displayName ?? ''
}

/**
 * 为导入模板组生成主行单条记录的删除确认气泡上下文
 *
 * @param group 模板组
 * @returns 删除确认弹层的上下文
 */
function importDeletePopover(group: FileTemplateGroup): ConfirmPopoverContext {
  const record = importRecord(group)

  if (record) {
    return props.ctx.remove.rowPopover(record)
  }
  return {
    message: () => '',
    onConfirm: () => true,
  }
}

/**
 * 切换模板类型筛选，只转发合法的类型过滤值
 *
 * @param value 选中的筛选值
 */
function handleTypeFilterChange(value: string | number) {
  if (
    value === ''
    || value === FILE_TEMPLATE_TYPE.IMPORT
    || value === FILE_TEMPLATE_TYPE.DOCUMENT
    || value === FILE_TEMPLATE_TYPE.DATASET
  ) {
    props.ctx.setTypeFilter(value)
  }
}
</script>

<template>
  <PageMain>
    <DataTableRoot class="h-full flex-1">
      <template #toolbar>
        <DataTableToolbar
          v-model:search="keyword"
          :table="props.ctx.table"
          :loading="props.ctx.loading.value"
          :search-placeholder="t('page.system.fileTemplate.search')"
          show-toggle-all-expanded
          @refresh="props.ctx.refresh"
        >
          <template #actions>
            <HoverDropdownMenu v-if="authStore.hasPerm('sys:file-template:create')" side="bottom" align="start">
              <template #trigger>
                <Button size="sm">
                  <Plus class="size-4" aria-hidden="true" />
                  {{ t('page.system.fileTemplate.create') }}
                  <ChevronDown class="size-4" aria-hidden="true" />
                </Button>
              </template>
              <DropdownMenuItem @select="props.ctx.handleOpenCreateSheet(FILE_TEMPLATE_TYPE.IMPORT)">
                {{ t('file.template.type.IMPORT') }}
              </DropdownMenuItem>
              <DropdownMenuItem @select="props.ctx.handleOpenCreateSheet(FILE_TEMPLATE_TYPE.DOCUMENT)">
                {{ t('file.template.type.DOCUMENT') }}
              </DropdownMenuItem>
              <DropdownMenuItem @select="props.ctx.handleOpenCreateSheet(FILE_TEMPLATE_TYPE.DATASET)">
                {{ t('file.template.type.DATASET') }}
              </DropdownMenuItem>
            </HoverDropdownMenu>
            <OptionSelect
              class="w-48 max-w-full"
              :model-value="props.ctx.businessFilter.value"
              :options="props.ctx.businessOptions.value"
              :aria-label="t('page.system.fileTemplate.column.business')"
              :search-placeholder="t('page.system.fileTemplate.searchBusiness')"
              show-all
              :all-label="t('page.system.fileTemplate.allBusinesses')"
              :all-hint="String(props.ctx.totalGroupCount.value)"
              @update:model-value="value => props.ctx.setBusinessFilter(value ?? '')"
            />
            <ResponsiveTabs
              :model-value="props.ctx.typeFilter.value"
              :options="typeOptions"
              :label="t('page.system.fileTemplate.column.templateType')"
              @update:model-value="handleTypeFilterChange"
            >
              <template #suffix="{ option }">
                <span class="text-caption-muted">{{ option.count }}</span>
              </template>
            </ResponsiveTabs>
          </template>
        </DataTableToolbar>
      </template>

      <DataTableTable
        :table="props.ctx.table"
        :loading="props.ctx.loading.value"
        fill-column="summary"
        :empty-text="keyword.trim() ? t('common.noResults') : t('page.system.fileTemplate.empty')"
        @refresh="props.ctx.refresh"
        @row-click="(row) => row.getCanExpand() && row.toggleExpanded()"
      >
        <template #cell-name="{ row, cell }">
          <div v-if="row.kind === 'business'" class="row min-w-0 gap-tight">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              class="tree-expand-trigger"
              :aria-label="cell.row.getIsExpanded() ? t('dataTable.collapse') : t('dataTable.expand')"
              :aria-expanded="cell.row.getIsExpanded()"
              @click.stop="cell.row.toggleExpanded()"
            >
              <ChevronRight class="size-3.5 transition-transform" :class="cell.row.getIsExpanded() && 'rotate-90'" aria-hidden="true" />
            </Button>
            <span
              class="min-w-0 truncate font-semibold"
              :title="`${props.ctx.moduleLabel(row.businessModule)} / ${props.ctx.businessLabel(row)}`"
            >
              {{ props.ctx.moduleLabel(row.businessModule) }} / {{ props.ctx.businessLabel(row) }}
            </span>
          </div>
          <div v-else class="row min-w-0 gap-tight" :class="cell.row.depth > 0 && 'pl-base'">
            <Button
              v-if="cell.row.getCanExpand()"
              type="button"
              variant="ghost"
              size="icon"
              class="tree-expand-trigger"
              :aria-label="cell.row.getIsExpanded() ? t('dataTable.collapse') : t('dataTable.expand')"
              :aria-expanded="cell.row.getIsExpanded()"
              @click.stop="cell.row.toggleExpanded()"
            >
              <ChevronRight class="size-3.5 transition-transform" :class="cell.row.getIsExpanded() && 'rotate-90'" aria-hidden="true" />
            </Button>
            <span v-else class="size-6 shrink-0" aria-hidden="true" />
            <span class="min-w-0 truncate font-medium" :title="mainDisplayName(row.group)">
              {{ mainDisplayName(row.group) }}
            </span>
          </div>
        </template>
        <template #cell-status="{ row }">
          <div v-if="row.kind === 'group'" class="row-center">
            <component :is="renderDictBadge(statusDict, row.group.status)" />
          </div>
        </template>
        <template #cell-actions="{ row }">
          <DataTableRowActions
            v-if="row.kind === 'group'"
            :row="row.group"
            :actions="props.ctx.groupActions.value"
            class="justify-center"
          >
            <template #action-delete="action">
              <DataTableRowActionPopover
                v-if="importRecord(row.group)"
                :action="action"
                :ctx="importDeletePopover(row.group)"
              />
            </template>
            <template #action-override="action">
              <DataTableRowActionPopover :action="action" :ctx="props.ctx.override.rowPopover(row.group)" />
            </template>
            <template #action-restore="action">
              <DataTableRowActionPopover :action="action" :ctx="props.ctx.restore.rowPopover(row.group)" />
            </template>
          </DataTableRowActions>
        </template>
        <template #context-menu="{ row }">
          <DataTableRowContextMenu
            v-if="row.kind === 'group'"
            :row="row.group"
            :actions="props.ctx.groupActions.value"
          />
        </template>
        <template #expanded-row="{ row }">
          <FileTemplateRecordList
            v-if="row.kind === 'group'"
            :group="row.group"
            :ctx="props.ctx"
            :table-key="props.recordTableKey"
          />
        </template>
      </DataTableTable>

      <template #pagination>
        <DataTablePagination :table="props.ctx.table" :loading="props.ctx.loading.value" />
      </template>
    </DataTableRoot>

    <FileTemplateOperateSheet :ctx="props.ctx" />
    <ConfirmDialog :ctx="props.ctx.remove.dialog" :title="t('common.delete')" />
    <ConfirmDialog :ctx="props.ctx.status.dialog" :title="t('common.status')" :destructive="false" />
    <ConfirmDialog :ctx="props.ctx.override.dialog" :title="t('page.system.fileTemplate.override')" :destructive="false" />
    <ConfirmDialog :ctx="props.ctx.restore.dialog" :title="t('page.system.fileTemplate.restore')" />
  </PageMain>
</template>
