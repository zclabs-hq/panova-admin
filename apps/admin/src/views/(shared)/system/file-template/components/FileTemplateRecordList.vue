<script setup lang="ts">
import type { UseFileTemplatePageReturn } from '../composables/useFileTemplatePage'
import type { FileTemplateGroup, FileTemplateRecordRow } from '../shared'
import { DataTableRoot, DataTableRowActionPopover, DataTableRowActions, DataTableRowContextMenu, DataTableTable, useDataTable } from '@panova/framework/components/data-table'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE } from '@panova/framework/enums'
import { renderDictBadge } from '@panova/framework/lib/dict'
import { BADGE_BASE_CLASS } from '@panova/ui/lib/tone'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { toRecordRow } from '../shared'
import { createFileTemplateRecordColumns } from '../table/columns'

// 展开单据或数据模板组，按语言和格式列出各条记录及可用操作
defineOptions({ name: 'FileTemplateRecordList' })

const props = defineProps<Props>()

interface Props {
  /** 展开的模板组 */
  group: FileTemplateGroup
  /** 文件模板页状态 */
  ctx: UseFileTemplatePageReturn
  /** 明细表的列布局标识 */
  tableKey: string
}

const { t } = useI18n()

/** 启停状态字典 */
const statusDict = useDict(DICT_TYPE.COMMON_STATUS)

/** 供操作列判断权限的明细记录，包含所属模板组 */
const rows = computed(() => props.group.records.map(record => toRecordRow(props.group, record)))

/** 按语言和格式展示组内记录的明细表 */
const { table } = useDataTable<FileTemplateRecordRow>({
  tableKey: props.tableKey,
  data: rows,
  columns: computed(() => createFileTemplateRecordColumns(t, props.ctx.localeLabel)),
  rowId: row => row.id,
  showIndex: false,
  enableRowSelection: false,
})
</script>

<template>
  <div class="expanded-table-panel">
    <DataTableRoot role="region" :aria-label="t('page.system.fileTemplate.column.format')">
      <DataTableTable :table="table" fill-column="content" :show-footer="false">
        <template #cell-status="{ row }">
          <div class="row-center gap-tight">
            <component :is="renderDictBadge(statusDict, row.status)" />
            <span v-if="row.archiveFile" class="bg-muted text-muted-foreground" :class="[BADGE_BASE_CLASS]">
              {{ t('page.system.fileTemplate.archive') }}
            </span>
          </div>
        </template>
        <template #cell-actions="{ row }">
          <DataTableRowActions :row="row" :actions="props.ctx.recordActions.value" class="justify-center">
            <template #action-delete="action">
              <DataTableRowActionPopover :action="action" :ctx="props.ctx.remove.rowPopover(row)" />
            </template>
          </DataTableRowActions>
        </template>
        <template #context-menu="{ row }">
          <DataTableRowContextMenu :row="row" :actions="props.ctx.recordActions.value" />
        </template>
      </DataTableTable>
    </DataTableRoot>
  </div>
</template>
